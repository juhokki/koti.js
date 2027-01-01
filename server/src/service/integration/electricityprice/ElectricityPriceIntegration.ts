import cron, { type ScheduledTask } from "node-cron";
import fetch from "node-fetch";
import IntegrationBase from "../IntegrationBase.ts";
import Value from "../../../model/Value.ts";
import {
	DeviceType,
	IntegrationType,
	MeasurementType
} from "../../../../../shared/constants.ts";
import type ElectricityPriceIntegrationConfig from "./ElectricityPriceIntegrationConfig.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import logger from "../../../util/log/logger.ts";
import type { Parameter } from "../../../../../shared/api.ts";
import type { DeviceTypeDefinition } from "../../../../../shared/model.ts";

export interface ElectricityPriceEntry {
	Rank: number | null;
	DateTime: string | null;
	PriceNoTax: number | null;
	PriceWithTax: number | null;
}

const SLOT_MS = 15 * 60_000;

interface PriceSlot {
	start: number;
	// Date in the price area, e.g. 2026-11-03.
	day: string;
	// Offset of the price area from UTC.
	offsetMs: number;
	price: number;
}

export default class ElectricityPriceIntegration extends IntegrationBase {
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.ElectricityPrice,
				name: "Electricity price",
				measurements: [
					{
						id: "currentPrice",
						name: "Price",
						type: MeasurementType.Number,
						unit: "c/kWh",
						icon: "bolt"
					},
					{
						id: "averagePriceToday",
						name: "Average price today",
						type: MeasurementType.Number,
						unit: "c/kWh",
						icon: "bolt"
					},
					{
						id: "averagePriceTomorrow",
						name: "Average price tomorrow",
						type: MeasurementType.Number,
						unit: "c/kWh",
						icon: "bolt"
					}
				]
			}
		];
	}

	options: ElectricityPriceIntegrationConfig;
	task: ScheduledTask | undefined;
	currentPriceTask: ScheduledTask | undefined;
	lastUpdated: string | undefined;
	private priceSlots: PriceSlot[] = [];
	private currentPriceSlotStart: number | undefined;
	private averagesDay: string | undefined;
	private fetchFailed = false;

	constructor(
		services: ServiceLocator,
		options: ElectricityPriceIntegrationConfig
	) {
		super(services);

		this.options = options;
	}

	private average(slots: PriceSlot[]) {
		return slots.reduce((sum, slot) => sum + slot.price, 0) / slots.length;
	}

	private toCents(euros: number) {
		return Number((euros * 100).toFixed(2));
	}

	private getCurrentPriceSlot(timestamp: number) {
		return this.priceSlots.find(
			(slot) =>
				slot.start <= timestamp && timestamp < slot.start + SLOT_MS
		);
	}

	// The date in the price area, which may be in another time zone than the
	// server. Its offset changes with daylight saving time, so it is taken
	// from the latest started slot.
	private getDay(timestamp: number): string | undefined {
		const slot =
			this.priceSlots.findLast((slot) => slot.start <= timestamp) ??
			this.priceSlots[0];

		return (
			slot &&
			new Date(timestamp + slot.offsetMs).toISOString().slice(0, 10)
		);
	}

	// The average is null when the prices of the day are not known, e.g. those of
	// tomorrow from midnight until they are fetched.
	private getAverages(today: string | undefined) {
		if (today === undefined) {
			return [];
		}

		const tomorrow = this.priceSlots.find((slot) => slot.day > today)?.day;

		return [
			{ measurementId: "averagePriceToday", day: today },
			{ measurementId: "averagePriceTomorrow", day: tomorrow }
		].map(({ measurementId, day }) => {
			const slots = this.priceSlots.filter((slot) => slot.day === day);

			return {
				measurementId,
				value:
					slots.length > 0 ? this.toCents(this.average(slots)) : null
			};
		});
	}

	override getParameters(): Parameter[] {
		return [
			{ name: "Region", value: this.options.region },
			{ name: "Schedule", value: this.options.cron },
			{ name: "Last updated", value: this.lastUpdated ?? "Never" }
		];
	}

	override async start() {
		this.task = cron.schedule(this.options.cron, () => {
			this.update().catch((e: unknown) => {
				logger.error(e, "Failed to fetch electricity prices.");
			});
		});
		this.currentPriceTask = cron.schedule("*/15 * * * *", () => {
			const update = this.fetchFailed
				? this.update()
				: this.updateCurrentPrice();

			update.catch((e: unknown) => {
				logger.error(e, "Failed to update electricity prices.");
			});
		});

		try {
			await this.update();
		} catch (e) {
			logger.error(e, "Failed to fetch electricity prices.");
		}
	}

	override async stop() {
		if (this.task) {
			await this.task.stop();
		}
		if (this.currentPriceTask) {
			await this.currentPriceTask.stop();
		}
	}

	async update() {
		try {
			this.priceSlots = await this.fetchPrices();
			this.fetchFailed = false;
		} catch (e) {
			// Retried when the current price is next updated.
			this.fetchFailed = true;
			// The prices fetched earlier may still cover the current time.
			await this.updateCurrentPrice();
			throw e;
		}

		await this.writePrices(true);
		this.lastUpdated = new Date().toISOString();
	}

	async updateCurrentPrice() {
		await this.writePrices(false);
	}

	private async fetchPrices(): Promise<PriceSlot[]> {
		const url = `https://api.spot-hinta.fi/TodayAndDayForward?region=${encodeURIComponent(this.options.region)}&priceResolution=15`;
		const response = await fetch(url, { method: "GET" });

		if (!response.ok) {
			throw new Error(
				`Fetching electricity prices failed with status ${String(response.status)}`
			);
		}

		const data = (await response.json()) as ElectricityPriceEntry[];
		const slots: PriceSlot[] = [];

		for (const entry of data) {
			if (entry.DateTime === null || entry.PriceWithTax === null) {
				continue;
			}

			// The time is local time in the price area with its UTC offset,
			// e.g. 2026-11-03T12:15:00+02:00.
			const start = new Date(entry.DateTime).getTime();
			const localTime = new Date(
				`${entry.DateTime.slice(0, 19)}Z`
			).getTime();

			slots.push({
				start,
				day: entry.DateTime.slice(0, 10),
				offsetMs: localTime - start,
				price: entry.PriceWithTax
			});
		}

		logger.debug(
			{ slotCount: slots.length },
			"Fetched electricity prices."
		);

		return slots.sort((a, b) => a.start - b.start);
	}

	// Writes the current price when it has changed, and the average prices
	// after a fetch or when the day has changed.
	private async writePrices(fetched: boolean) {
		const now = Date.now();
		const current = this.getCurrentPriceSlot(now);
		const day = this.getDay(now);
		const prices: { measurementId: string; value: number | null }[] = [];

		if (current && current.start !== this.currentPriceSlotStart) {
			prices.push({
				measurementId: "currentPrice",
				value: this.toCents(current.price)
			});
		}

		if (fetched || day !== this.averagesDay) {
			prices.push(...this.getAverages(day));
		}

		const devices = this.services
			.getAssetService()
			.getDevicesWithIntegration(
				IntegrationType.ElectricityPriceIntegration
			);

		if (prices.length === 0 || devices.length === 0) {
			return;
		}

		await this.services.getDataService().write(
			devices.flatMap(({ id: deviceId }) =>
				prices.map(
					({ measurementId, value }) =>
						new Value(deviceId, measurementId, value)
				)
			),
			{ allowNull: true }
		);

		this.averagesDay = day;
		if (current) {
			this.currentPriceSlotStart = current.start;
		}
	}
}
