import ServiceBase from "../ServiceBase.ts";
import * as Messages from "../../constants/Messages.ts";
import DatabaseFactory from "./database/DatabaseFactory.ts";
import type DataServiceSettings from "./DataServiceSettings.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type Database from "./database/Database.ts";
import ValueCache from "./ValueCache.ts";
import type Value from "../../model/Value.ts";
import { MeasurementType } from "../../../../shared/constants.ts";
import logger from "../../util/log/logger.ts";
import type Measurement from "../../model/Measurement.ts";
import type { Parameter } from "../../../../shared/api.ts";

// Values wait in memory while the database is unavailable.
export const RETRY_INTERVAL_MS = 30_000;
export const MAX_WAITING_VALUES = 100_000;

export default class DataService extends ServiceBase {
	options: DataServiceSettings;
	database: Database;
	latestValueCache = new ValueCache();
	private readonly incomingValueCounts = new Array<number>(60).fill(0);
	private readonly incomingValueBucketSeconds = new Array<number>(60).fill(
		-1
	);
	// Failed writes, oldest first.
	private waitingWrites: Value[][] = [];
	private retryTimeoutId: NodeJS.Timeout | undefined;
	private retry: Promise<void> | undefined;

	constructor(services: ServiceLocator, options: DataServiceSettings) {
		super(services);

		this.options = options;
		this.database = this.buildDatabase();
	}

	override getParameters(): Parameter[] {
		return [
			{ name: "Database", value: this.database.constructor.name },
			{
				name: "Cached values count",
				value: this.latestValueCache.values().length
			},
			{
				name: "Incoming values per minute",
				value: this.getIncomingValuesPerMinute()
			},
			{
				name: "Values waiting for database",
				value: this.getWaitingValuesCount()
			}
		];
	}

	getWaitingValuesCount() {
		return this.waitingWrites.reduce(
			(count, values) => count + values.length,
			0
		);
	}

	getIncomingValuesPerMinute() {
		const currentSecond = Math.floor(Date.now() / 1000);
		const oldestSecond = currentSecond - 59;

		return this.incomingValueCounts.reduce((total, count, index) => {
			const bucketSecond = this.incomingValueBucketSeconds[index];
			if (
				bucketSecond !== undefined &&
				bucketSecond >= oldestSecond &&
				bucketSecond <= currentSecond
			) {
				return total + count;
			}
			return total;
		}, 0);
	}

	private recordIncomingValues(count: number) {
		if (count === 0) {
			return;
		}

		const currentSecond = Math.floor(Date.now() / 1000);
		const bucketIndex = currentSecond % 60;
		if (this.incomingValueBucketSeconds[bucketIndex] !== currentSecond) {
			this.incomingValueBucketSeconds[bucketIndex] = currentSecond;
			this.incomingValueCounts[bucketIndex] = 0;
		}

		this.incomingValueCounts[bucketIndex] =
			(this.incomingValueCounts[bucketIndex] ?? 0) + count;
	}

	override async start() {
		const startupStartedAt = Date.now();
		const databaseName = this.database.constructor.name;
		const databaseStartedAt = Date.now();

		logger.debug({ database: databaseName }, "Starting database.");

		await this.database.start();

		logger.debug(
			{
				database: databaseName,
				durationMs: Date.now() - databaseStartedAt
			},
			"Database started."
		);

		const cacheStartedAt = Date.now();
		this.latestValueCache = await this.initializeCache();

		logger.debug(
			{
				durationMs: Date.now() - cacheStartedAt,
				totalDurationMs: Date.now() - startupStartedAt
			},
			"Data service startup complete."
		);
	}

	override async stop() {
		clearTimeout(this.retryTimeoutId);
		await this.retryWaitingWrites();
		clearTimeout(this.retryTimeoutId);

		const lostCount = this.getWaitingValuesCount();
		if (lostCount > 0) {
			logger.error(
				{ valueCount: lostCount },
				"Values were lost, the database is unavailable."
			);
		}

		await this.database.stop();
	}

	buildDatabase() {
		const factory = new DatabaseFactory(this.options.database);
		const database = factory.create();

		return database;
	}

	async initializeCache(): Promise<ValueCache> {
		const cache = new ValueCache();
		const readStartedAt = Date.now();
		const values = await this.database.readLatestValues();

		logger.debug(
			{
				durationMs: Date.now() - readStartedAt,
				valueCount: values.length
			},
			"Read latest values for cache."
		);

		const cacheStartedAt = Date.now();
		values.forEach((value) => {
			cache.set(value.deviceId, value.measurementId, value);
		});

		logger.debug(
			{
				durationMs: Date.now() - cacheStartedAt,
				valueCount: values.length
			},
			"Populated latest-value cache."
		);

		return cache;
	}

	readLatestValues() {
		return this.latestValueCache.values();
	}

	readLatestValue(deviceId: string, measurementId: string) {
		return this.latestValueCache.get(deviceId, measurementId);
	}

	readDeviceValues(deviceId: string, startTime: number, endTime: number) {
		return this.database.readValueRange(deviceId, startTime, endTime);
	}

	readMeasurementValues(
		...args: Parameters<Database["readMeasurementValues"]>
	) {
		return this.database.readMeasurementValues(...args);
	}

	readSummary(...args: Parameters<Database["readSummary"]>) {
		return this.database.readSummary(...args);
	}

	/**
	 * Null values are written only when allowed. By default they are rejected
	 * like other values of a wrong type, as they come from devices and services
	 * that do not mean them.
	 */
	async write(
		values: Value[],
		{ allowNull = false }: { allowNull?: boolean } = {}
	): Promise<void> {
		this.recordIncomingValues(values.length);
		const newValues: Value[] = [];

		values.forEach((value) => {
			let measurement;

			try {
				measurement = this.services
					.getAssetService()
					.getMeasurement(value.deviceId, value.measurementId);
			} catch (error) {
				// Measurement not configured, value can be ignored...
				return;
			}

			const isAllowedNull =
				allowNull &&
				value.value === null &&
				measurement.type !== MeasurementType.Counter;

			if (
				!isAllowedNull &&
				!this.verifyMeasurementType(measurement, value)
			) {
				logger.warn(
					{ measurement, value },
					"Value type does not match measurement type."
				);
				return;
			}

			const currentValue = this.latestValueCache.get(
				value.deviceId,
				value.measurementId
			);

			if (measurement.type === MeasurementType.Counter) {
				if (currentValue) {
					// Increment counter type by new value.
					value.value =
						(currentValue.value as number) +
						(value.value as number);
				}
			}

			if (currentValue?.value === value.value) {
				// Value has not changed, only its time is updated.
				if (value.time > currentValue.time) {
					this.latestValueCache.set(
						value.deviceId,
						value.measurementId,
						value
					);
					this.emit(
						Messages.VALUE_REPEATED,
						value.deviceId,
						value.measurementId,
						value
					);
				}
				return;
			}

			newValues.push(value);
		});

		if (newValues.length === 0) {
			return Promise.resolve();
		}

		newValues.forEach((value) => {
			this.latestValueCache.set(
				value.deviceId,
				value.measurementId,
				value
			);
			this.emit(
				Messages.VALUE_UPDATED,
				value.deviceId,
				value.measurementId,
				value
			);
		});

		if (this.waitingWrites.length > 0) {
			this.addWaitingWrite(newValues);
			return;
		}

		try {
			await this.database.write(newValues);
		} catch (e) {
			logger.error(e, "Failed to write values.");

			if (this.database.isUnavailableError(e)) {
				this.addWaitingWrite(newValues);
				this.queueRetry();
			}
		}
	}

	private addWaitingWrite(values: Value[]) {
		this.waitingWrites.push(values);

		let count = this.getWaitingValuesCount();
		let droppedCount = 0;
		while (count > MAX_WAITING_VALUES && this.waitingWrites.length > 1) {
			const dropped = this.waitingWrites.shift()?.length ?? 0;
			count -= dropped;
			droppedCount += dropped;
		}

		if (droppedCount > 0) {
			logger.warn(
				{ valueCount: droppedCount },
				"Too many values waiting for the database, dropped the oldest."
			);
		}
	}

	private queueRetry() {
		clearTimeout(this.retryTimeoutId);
		this.retryTimeoutId = setTimeout(() => {
			void this.retryWaitingWrites();
		}, RETRY_INTERVAL_MS);
	}

	// Never rejects. A retry already in progress is not started again.
	private retryWaitingWrites(): Promise<void> {
		this.retry ??= this.writeWaitingValues().finally(() => {
			this.retry = undefined;
		});

		return this.retry;
	}

	private async writeWaitingValues() {
		let writtenCount = 0;

		for (
			let values = this.waitingWrites[0];
			values !== undefined;
			values = this.waitingWrites[0]
		) {
			try {
				await this.database.write(values);
				writtenCount += values.length;
			} catch (e) {
				if (this.database.isUnavailableError(e)) {
					logger.warn(
						{ valueCount: this.getWaitingValuesCount() },
						"Database is still unavailable, values are waiting."
					);
					this.queueRetry();
					return;
				}

				// Retrying would fail again and block the other values.
				logger.error(e, "Failed to write values.");
			}

			// New values may have dropped these from the queue meanwhile.
			if (this.waitingWrites[0] === values) {
				this.waitingWrites.shift();
			}
		}

		if (writtenCount > 0) {
			logger.info(
				{ valueCount: writtenCount },
				"Wrote the values that waited for the database."
			);
		}
	}

	verifyMeasurementType(measurement: Measurement, value: Value) {
		switch (measurement.type) {
			case MeasurementType.Number:
			case MeasurementType.Counter:
				return typeof value.value === "number";
			case MeasurementType.String:
				return typeof value.value === "string";
			case MeasurementType.Boolean:
				return typeof value.value === "boolean";
			default:
				throw new Error("Measurement type not recognized.");
		}
	}

	async control(value: Value): Promise<void> {
		logger.debug(
			{
				deviceId: value.deviceId,
				measurementId: value.measurementId,
				value: value.value
			},
			"Control requested."
		);

		const measurement = this.services
			.getAssetService()
			.getMeasurement(value.deviceId, value.measurementId);
		this.verifyMeasurementRange(measurement, value);

		await this.services
			.getIntegrationService()
			.onValueControlled(value.deviceId, value.measurementId, value);
	}

	private verifyMeasurementRange(measurement: Measurement, value: Value) {
		if (
			measurement.type !== MeasurementType.Number &&
			measurement.type !== MeasurementType.Counter
		) {
			return;
		}
		if (typeof value.value !== "number") {
			throw new Error(
				`Value for measurement ${measurement.id} must be numeric.`
			);
		}

		const isAllowed =
			measurement.steps !== undefined
				? measurement.steps.includes(value.value)
				: (measurement.min === undefined ||
						value.value >= measurement.min) &&
					(measurement.max === undefined ||
						value.value <= measurement.max);

		if (!isAllowed) {
			throw new Error(
				`Value ${String(value.value)} is not allowed for measurement ${measurement.id}.`
			);
		}
	}
}
