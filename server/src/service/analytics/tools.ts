import { tool } from "ai";
import { z } from "zod";
import type {
	CronScheduleOptions,
	ScheduleConfig,
	SuncalcScheduleOptions
} from "../../../../shared/config.ts";
import {
	AnalyticsTool,
	LOG_LEVELS,
	MeasurementType,
	ScheduleType
} from "../../../../shared/constants.ts";
import type { MetricsSample } from "../../../../shared/api.ts";
import type Measurement from "../../model/Measurement.ts";
import type Value from "../../model/Value.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type FindingStore from "./FindingStore.ts";
import { formatLocalTime, parseLocalTime } from "./time.ts";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const MAX_HISTORY_MS = 90 * DAY_MS;
const MAX_HISTORY_ROWS = 200;
const MAX_LOG_ENTRIES = 100;
const MAX_LOG_TEXT_LENGTH = 500;
const MAX_FINDINGS = 50;
const HISTORY_INTERVALS_MS = [
	MINUTE_MS,
	5 * MINUTE_MS,
	15 * MINUTE_MS,
	30 * MINUTE_MS,
	HOUR_MS,
	3 * HOUR_MS,
	6 * HOUR_MS,
	12 * HOUR_MS,
	DAY_MS
];

const END_DESCRIPTION =
	"Local time, not included in the range: a whole day ends at the next date. Null for now.";

const noInput = z.object({});

export function isNumeric({ type }: Measurement): boolean {
	return type === MeasurementType.Number || type === MeasurementType.Counter;
}

export function roundValue(value: number | null): number | null {
	return value === null ? null : Number(value.toPrecision(6));
}

// The location in the options of a sun schedule is left out.
function describeSchedule({ name, type, options, value }: ScheduleConfig) {
	return {
		name,
		when:
			type === ScheduleType.Cron
				? `cron ${(options as CronScheduleOptions).expression}`
				: (options as SuncalcScheduleOptions).property,
		value
	};
}

// After a start the latest values are read from the database, which only has
// changes. Whether the device has reported the same value since is not known.
export function describeLatest(latest: Value | undefined, startedAt: number) {
	if (!latest) {
		return { latestValue: null };
	}

	const time = formatLocalTime(latest.time);

	return {
		latestValue: latest.value,
		...(latest.time >= startedAt
			? { lastReport: time }
			: { lastSavedChange: time })
	};
}

export function getDevices(services: ServiceLocator, startedAt: number) {
	const assetService = services.getAssetService();
	const dataService = services.getDataService();

	return {
		assets: assetService
			.getAssets()
			.map(({ id, name, links, deviceIds }) => ({
				id,
				name,
				childAssetIds: links,
				deviceIds
			})),
		devices: assetService.getDevices().map((device) => ({
			id: device.id,
			name: device.name,
			type: device.type,
			onlineStatus: device.onlineStatus,
			measurements: device.measurements.map((measurement) => {
				const latest = dataService.readLatestValue(
					device.id,
					measurement.id
				);

				return {
					id: measurement.id,
					name: measurement.name,
					type: measurement.type,
					unit: measurement.unit,
					controllable: measurement.controllable,
					...describeLatest(latest, startedAt),
					alarms: measurement.alarms.map(({ name, type, limit }) => ({
						name,
						type,
						limit
					})),
					schedules: measurement.schedules.map(describeSchedule)
				};
			})
		}))
	};
}

export interface HistoryInput {
	deviceId: string;
	measurementId: string;
	start: string;
	end: string | null;
}

export async function getHistory(
	services: ServiceLocator,
	{ deviceId, measurementId, ...range }: HistoryInput
) {
	const measurement = services
		.getAssetService()
		.getMeasurement(deviceId, measurementId);
	const dataService = services.getDataService();
	const start = parseLocalTime(range.start);
	const end = range.end === null ? Date.now() : parseLocalTime(range.end);

	if (end <= start || end - start > MAX_HISTORY_MS) {
		throw new Error(
			"The end must be after the start, and the range at most 90 days."
		);
	}

	if (!isNumeric(measurement)) {
		const values = await dataService.readMeasurementValues(
			deviceId,
			measurementId,
			start,
			end,
			MAX_HISTORY_ROWS
		);

		return {
			columns: ["time", "value"],
			rows: values
				.map(({ time, value }) => [formatLocalTime(time), value])
				.reverse(),
			// Only the newest changes are returned when there are more.
			olderLeftOut: values.length === MAX_HISTORY_ROWS
		};
	}

	const interval =
		HISTORY_INTERVALS_MS.find(
			(interval) => (end - start) / interval <= MAX_HISTORY_ROWS
		) ?? DAY_MS;
	const summaries = await dataService.readSummary(
		deviceId,
		measurementId,
		start,
		end,
		interval
	);

	return {
		unit: measurement.unit,
		periodMinutes: interval / MINUTE_MS,
		columns: ["periodStart", "average", "min", "max", "changes"],
		rows: summaries.map(({ time, average, min, max, count }) => [
			formatLocalTime(time),
			roundValue(average),
			roundValue(min),
			roundValue(max),
			count
		])
	};
}

function getAlarms(services: ServiceLocator) {
	return services
		.getAlarmService()
		.getAlarms()
		.map(({ deviceId, measurementId, name, type, time }) => ({
			deviceId,
			measurementId,
			name,
			type,
			started: formatLocalTime(time)
		}));
}

export function describeFindings(store: FindingStore, since = 0) {
	return store.findings
		.filter(({ time }) => time >= since)
		.slice(0, MAX_FINDINGS)
		.map(
			({
				time,
				severity,
				deviceId,
				measurementId,
				title,
				description
			}) => ({
				time: formatLocalTime(time),
				severity,
				deviceId,
				measurementId,
				title: title.en,
				description: description.en
			})
		);
}

// Without this the AI would take missing entries for a time without errors.
export function describeLogBeginning(services: ServiceLocator) {
	const beginning = services.getLogService().getBeginning();

	return {
		logBeginsAt: beginning === null ? null : formatLocalTime(beginning)
	};
}

// Other fields of the entries can have any data, so they are left out.
export function getLogs(
	services: ServiceLocator,
	{ start, end }: { start: string | null; end: string | null }
) {
	const now = Date.now();
	const { entries } = services.getLogService().getLogs({
		start: start === null ? now - DAY_MS : parseLocalTime(start),
		end: end === null ? now : parseLocalTime(end),
		levels: [LOG_LEVELS.warn, LOG_LEVELS.error, LOG_LEVELS.fatal]
	});

	return {
		...describeLogBeginning(services),
		totalCount: entries.length,
		newest: entries.slice(0, MAX_LOG_ENTRIES).map((entry) => ({
			time: formatLocalTime(entry.time),
			level: entry.level >= LOG_LEVELS.error ? "error" : "warning",
			message: (entry.msg ?? "").slice(0, MAX_LOG_TEXT_LENGTH)
		}))
	};
}

// Averages of the samples of each hour.
export function getMetrics(services: ServiceLocator) {
	const hours = Map.groupBy(
		services.getMetricService().getSamples(),
		({ time }) => Math.floor(time / HOUR_MS) * HOUR_MS
	);

	return Array.from(hours, ([hour, samples]) => {
		const average = (key: Exclude<keyof MetricsSample, "time">) => {
			const values = samples
				.map((sample) => sample[key])
				.filter((value) => value !== null);

			return values.length > 0
				? roundValue(
						values.reduce((sum, value) => sum + value, 0) /
							values.length
					)
				: null;
		};

		return {
			hour: formatLocalTime(hour),
			cpuPercent: average("cpu"),
			systemLoad: average("load"),
			kotiMemoryBytes: average("processMemory"),
			systemMemoryPercent: average("systemMemory"),
			freeDiskPercent: average("freeDisk"),
			incomingValuesPerMinute: average("incomingValues"),
			valuesWaitingForDatabase: average("waitingValues"),
			requestsPerMinute: average("requests"),
			failedRequestsPerMinute: average("failedRequests"),
			responseTimeMs: average("responseTime"),
			browserConnections: average("connections"),
			warningsPerMinute: average("warnings"),
			errorsPerMinute: average("errors")
		};
	});
}

/** What the AI can do. The tools only read, and return only chosen fields. */
export function createTools(
	services: ServiceLocator,
	store: FindingStore,
	startedAt: number
) {
	const time = z
		.string()
		.describe(
			'Local time of the home, e.g. "2027-01-31 14:05". A date alone is the midnight at its start.'
		);

	return {
		[AnalyticsTool.GetDevices]: tool({
			description:
				"Lists assets (e.g. rooms), devices and their measurements with IDs, units, latest values, alarm limits and schedules.",
			inputSchema: noInput,
			execute: () => getDevices(services, startedAt)
		}),
		[AnalyticsTool.GetHistory]: tool({
			description:
				"Reads the history of one measurement, at most 90 days at a time. Numbers are summarized by period, so a shorter range is more detailed. Other values are returned as changes, the newest 200.",
			inputSchema: z.object({
				deviceId: z.string(),
				measurementId: z.string(),
				start: time,
				end: time.nullable().describe(END_DESCRIPTION)
			}),
			execute: (input) => getHistory(services, input)
		}),
		[AnalyticsTool.GetAlarms]: tool({
			description: "Lists the alarms that are active now.",
			inputSchema: noInput,
			execute: () => getAlarms(services)
		}),
		[AnalyticsTool.GetFindings]: tool({
			description:
				"Lists the newest findings of the automatic checks of the home.",
			inputSchema: noInput,
			execute: () => describeFindings(store)
		}),
		[AnalyticsTool.GetLogs]: tool({
			description:
				"Reads warnings and errors in the log of the Koti server, the newest 100 of the time range. The log is lost when Koti is restarted: nothing is known of the time before logBeginsAt, so tell that if the question is about it.",
			inputSchema: z.object({
				start: time.nullable().describe("Null for the last 24 hours."),
				end: time.nullable().describe(END_DESCRIPTION)
			}),
			execute: (input) => getLogs(services, input)
		}),
		[AnalyticsTool.GetMetrics]: tool({
			description:
				"Reads metrics of the Koti server, averages of each hour for at most the last 24 hours.",
			inputSchema: noInput,
			execute: () => getMetrics(services)
		})
	};
}
