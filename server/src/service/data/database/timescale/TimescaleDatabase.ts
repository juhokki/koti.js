import pg from "pg";
import format from "pg-format";
import type Database from "../Database.ts";
import type { ValueSummary } from "../Database.ts";
import Value from "../../../../model/Value.ts";
import type TimescaleDatabaseSettings from "./TimescaleDatabaseSettings.ts";
import type TimescaleValueRow from "./TimescaleValueRow.ts";
import type { ValueType } from "../../../../../../shared/model.ts";
import logger from "../../../../util/log/logger.ts";

export const TABLE_VALUES = "values";
const INDEX_VALUES_DEVICE_MEASUREMENT_TIME =
	"values_device_measurement_time_idx";
const CONNECTION_TIMEOUT_MS = 10_000;
// Classes of PostgreSQL error codes: connection exceptions, insufficient
// resources (e.g. too many connections) and shutdown or startup.
const UNAVAILABLE_ERROR_CLASSES = ["08", "53", "57"];

export default class TimescaleDatabase implements Database {
	// A pool replaces broken connections, e.g. after a database restart.
	pool: pg.Pool;
	options: TimescaleDatabaseSettings;

	constructor(options: TimescaleDatabaseSettings) {
		this.options = options;

		this.pool = new pg.Pool({
			host: this.options.host,
			port: this.options.port,
			database: this.options.database,
			user: this.options.user,
			password: this.options.password,
			connectionTimeoutMillis: CONNECTION_TIMEOUT_MS
		});

		// Errors on idle connections must be handled, otherwise they crash
		// the process. The pool discards the broken connection.
		this.pool.on("error", (error) => {
			logger.error(error, "Idle database connection failed.");
		});
	}

	async start() {
		await this.createTablesIfNotExists();
	}

	async stop() {
		await this.pool.end();
	}

	async createTablesIfNotExists() {
		const query = format(
			`CREATE TABLE IF NOT EXISTS %I (
				time TIMESTAMPTZ NOT NULL,
				device_id TEXT NOT NULL,
				measurement_id TEXT NOT NULL,
				value_number decimal,
				value_string TEXT,
				value_boolean BOOLEAN
			)`,
			TABLE_VALUES
		);

		await this.pool.query(query);

		const htQuery = format(
			`SELECT create_hypertable (
				%L, 
				by_range('time'), 
				true, 
				true, 
				false
			)`,
			TABLE_VALUES
		);

		// Add index for faster queries for readLatestValues
		await this.pool.query(
			format(
				`CREATE INDEX IF NOT EXISTS %I ON %I (device_id, measurement_id, time DESC)`,
				INDEX_VALUES_DEVICE_MEASUREMENT_TIME,
				TABLE_VALUES
			)
		);

		await this.pool.query(htQuery);
	}

	async readLatestValues() {
		const query = format(
			`SELECT * FROM (
				SELECT DISTINCT ON (device_id, measurement_id) * 
				FROM %I 
				ORDER BY device_id, measurement_id, time DESC
			) v 
			ORDER BY time DESC`,
			TABLE_VALUES
		);

		const result = await this.pool.query<TimescaleValueRow>(query);

		return result.rows.map((row) => {
			return new Value(
				row.device_id,
				row.measurement_id,
				this.getRowValue(row),
				new Date(row.time).getTime()
			);
		});
	}

	async readValueRange(deviceId: string, startTime: number, endTime: number) {
		const query = format(
			`SELECT * FROM %I
			WHERE device_id = %L
			AND time >= %L
			AND time <= %L
			ORDER BY time DESC`,
			TABLE_VALUES,
			deviceId,
			new Date(startTime),
			new Date(endTime)
		);

		const result = await this.pool.query<TimescaleValueRow>(query);

		return result.rows.map((row) => {
			return new Value(
				row.device_id,
				row.measurement_id,
				this.getRowValue(row),
				new Date(row.time).getTime()
			);
		});
	}

	async readMeasurementValues(
		deviceId: string,
		measurementId: string,
		startTime: number,
		endTime: number,
		limit: number
	) {
		const query = format(
			`SELECT * FROM %I
			WHERE device_id = %L
			AND measurement_id = %L
			AND time >= %L
			AND time <= %L
			ORDER BY time DESC
			LIMIT %s`,
			TABLE_VALUES,
			deviceId,
			measurementId,
			new Date(startTime),
			new Date(endTime),
			limit
		);

		const result = await this.pool.query<TimescaleValueRow>(query);

		return result.rows.map(
			(row) =>
				new Value(
					row.device_id,
					row.measurement_id,
					this.getRowValue(row),
					new Date(row.time).getTime()
				)
		);
	}

	async readSummary(
		deviceId: string,
		measurementId: string,
		startTime: number,
		endTime: number,
		intervalMs: number
	): Promise<ValueSummary[]> {
		const query = format(
			`SELECT
				floor((extract(epoch FROM time) * 1000 - %1$s) / %2$s) AS period,
				avg(value_number) AS average,
				min(value_number) AS min,
				max(value_number) AS max,
				count(*) AS count
			FROM %3$I
			WHERE device_id = %4$L
			AND measurement_id = %5$L
			AND time >= %6$L
			AND time < %7$L
			GROUP BY period
			ORDER BY period`,
			startTime,
			intervalMs,
			TABLE_VALUES,
			deviceId,
			measurementId,
			new Date(startTime),
			new Date(endTime)
		);
		// Decimals and big integers are read as strings.
		const result = await this.pool.query<
			Record<"period" | "count", string> &
				Record<"average" | "min" | "max", string | null>
		>(query);
		const toNumber = (value: string | null) =>
			value === null ? null : Number(value);

		return result.rows.map(({ period, average, min, max, count }) => ({
			time: startTime + Number(period) * intervalMs,
			average: toNumber(average),
			min: toNumber(min),
			max: toNumber(max),
			count: Number(count)
		}));
	}

	async write(values: Value[]) {
		const query = format(
			`INSERT INTO %I 
			(time, device_id, measurement_id, value_number, value_string, value_boolean)
			VALUES %L`,
			TABLE_VALUES,
			values.map((value) => {
				return [
					new Date(value.time),
					value.deviceId,
					value.measurementId,
					typeof value.value === "number" ? value.value : null,
					typeof value.value === "string" ? value.value : null,
					typeof value.value === "boolean" ? value.value : null
				];
			})
		);

		await this.pool.query(query);
	}

	isUnavailableError(error: unknown) {
		if (!(error instanceof Error)) {
			return false;
		}

		const code = "code" in error ? String(error.code) : "";

		// Only errors sent by the database have a severity.
		if ("severity" in error) {
			return UNAVAILABLE_ERROR_CLASSES.includes(code.slice(0, 2));
		}

		// Errors of the system or the network, e.g. ECONNREFUSED or ETIMEDOUT.
		// Errors of Node.js itself have codes that start with ERR_.
		if (code.startsWith("E") && !code.startsWith("ERR_")) {
			return true;
		}

		// Lost connections and connection timeouts of pg have no code.
		return (
			error.message.startsWith("Connection terminated") ||
			error.message.startsWith("timeout exceeded")
		);
	}

	// A null value has a row where all the value columns are null.
	getRowValue(row: TimescaleValueRow): ValueType | null {
		if (row.value_number !== null) {
			// TODO: Decimal type can be to big for js Number.
			return Number(row.value_number);
		}

		if (row.value_boolean !== null) {
			return row.value_boolean;
		}

		return row.value_string;
	}
}
