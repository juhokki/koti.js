import { expect, test, vi } from "vitest";
import Value from "../../src/model/Value.js";
import {
	formatLocalTime,
	parseLocalTime
} from "../../src/service/analytics/time.js";
import {
	getDevices,
	describeLatest,
	getHistory,
	getLogs,
	getMetrics
} from "../../src/service/analytics/tools.js";
import { createServices } from "./analyticsFixtures.js";

const range = { start: "2027-01-01 00:00", end: "2027-01-02 00:00" };
const start = parseLocalTime(range.start);
const temperature = { deviceId: "sauna", measurementId: "temperature" };

test("Devices are described without scripts and locations", () => {
	const result = getDevices(createServices().services, 0);

	expect(result).toMatchObject({
		assets: [{ id: "home", deviceIds: ["sauna"] }],
		devices: [
			{
				id: "sauna",
				measurements: [
					{
						id: "temperature",
						unit: "°C",
						latestValue: 72.5,
						alarms: [{ name: "Hot", limit: 90 }],
						schedules: [{ name: "Evening", when: "sunset" }]
					},
					{ id: "door", latestValue: null }
				]
			}
		]
	});
	expect(JSON.stringify(result)).not.toMatch(/script|60\.123|24\.987/);
});

test("The history of numbers is summarized to at most 200 periods", async () => {
	const readSummary = vi
		.fn()
		.mockResolvedValue([
			{ time: start, average: 70.55555555, min: 70, max: 71, count: 3 }
		]);
	const { services } = createServices({ readSummary });
	const result = await getHistory(services, { ...temperature, ...range });

	expect(readSummary).toHaveBeenCalledWith(
		"sauna",
		"temperature",
		start,
		parseLocalTime(range.end),
		15 * 60_000
	);
	expect(result).toMatchObject({
		unit: "°C",
		periodMinutes: 15,
		rows: [["2027-01-01 00:00:00", 70.5556, 70, 71, 3]]
	});
});

test("The history of other values is a list of changes, oldest first", async () => {
	const readMeasurementValues = vi
		.fn()
		.mockResolvedValue([
			new Value("sauna", "door", true, start + 1000),
			new Value("sauna", "door", false, start)
		]);
	const { services } = createServices({ readMeasurementValues });
	const result = await getHistory(services, {
		deviceId: "sauna",
		measurementId: "door",
		...range
	});

	expect(result).toEqual({
		columns: ["time", "value"],
		rows: [
			["2027-01-01 00:00:00", false],
			["2027-01-01 00:00:01", true]
		],
		olderLeftOut: false
	});
});

test.each([
	{ ...range, end: "2026-12-31" },
	{ ...range, end: "2027-05-01" },
	{ ...range, start: "yesterday" },
	{ ...range, measurementId: "made-up" }
])("An invalid history request is rejected: %j", async (input) => {
	const { services } = createServices();

	await expect(
		getHistory(services, { ...temperature, ...input })
	).rejects.toThrow();
});

test("Logs have warnings and errors without other fields", () => {
	const { services, logBuffer } = createServices();
	const time = Date.now() - 1000;
	logBuffer.add({ level: 30, time, msg: "info" });
	logBuffer.add({ level: 40, time, msg: "a".repeat(1000), token: "secret" });
	for (let i = 0; i < 100; i++) {
		logBuffer.add({ level: 50, time, err: { stack: "secret" } });
	}
	const result = getLogs(services, { start: null, end: null });

	expect(result.logBeginsAt).toBe(formatLocalTime(time));
	expect(result.totalCount).toBe(101);
	expect(result.newest).toHaveLength(100);
	expect(result.newest[0]).toEqual({
		time: formatLocalTime(time),
		level: "error",
		message: ""
	});
	expect(JSON.stringify(result)).not.toContain("secret");
});

test("Metrics are averaged by hour", () => {
	const hour = parseLocalTime("2027-01-01 10:00");
	const { services } = createServices({
		samples: [
			{ time: hour, cpu: null, requests: 1, responseTime: null },
			{ time: hour + 60_000, cpu: 4, requests: 2, responseTime: null },
			{ time: hour + 3_600_000, cpu: 6, requests: 3, responseTime: 5 }
		]
	});

	expect(getMetrics(services)).toMatchObject([
		{
			hour: "2027-01-01 10:00:00",
			cpuPercent: 4,
			requestsPerMinute: 1.5,
			responseTimeMs: null
		},
		{ cpuPercent: 6, requestsPerMinute: 3, responseTimeMs: 5 }
	]);
});

test("Only values received since the start are called reports", () => {
	const value = new Value("sauna", "temperature", 20, start);

	expect(describeLatest(value, start)).toEqual({
		latestValue: 20,
		lastReport: "2027-01-01 00:00:00"
	});
	expect(describeLatest(value, start + 1)).toEqual({
		latestValue: 20,
		lastSavedChange: "2027-01-01 00:00:00"
	});
});

test.each(["2027-01-31", "2027-07-31"])(
	"A date alone is its local midnight: %s",
	(date) => {
		expect(formatLocalTime(parseLocalTime(date))).toBe(`${date} 00:00:00`);
	}
);
