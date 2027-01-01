import { vi, expect, test } from "vitest";
import Value from "../../src/model/Value.js";
import TimescaleDatabase from "../../src/service/data/database/timescale/TimescaleDatabase.js";
import logger from "../../src/util/log/logger.js";

const mockQuery = vi.hoisted(() => vi.fn());
const mockEnd = vi.hoisted(() => vi.fn());
const mockOn = vi.hoisted(() => vi.fn());

vi.mock("pg", () => {
	return {
		default: {
			Pool: vi.fn().mockImplementation(function () {
				return {
					query: mockQuery,
					end: mockEnd,
					on: mockOn
				};
			})
		}
	};
});

const date = new Date();
vi.useFakeTimers();
vi.setSystemTime(date.getTime());

const settings = {
	type: "timescale",
	host: "localhost",
	port: 5432,
	database: "test",
	user: "test",
	password: "test"
};

test("TimescaleDatabase is created", () => {
	const database = new TimescaleDatabase(settings);

	expect(database).not.toBe(null);
});

test("TimescaleDatabase is started and stopped", async () => {
	const database = new TimescaleDatabase(settings);

	await database.start();

	expect(mockQuery).toHaveBeenCalledTimes(3);

	await database.stop();

	expect(mockEnd).toHaveBeenCalled();
});

test("Latest values can be read", async () => {
	const result = {
		rows: [
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-1",
				value_number: "10",
				value_boolean: null,
				value_string: null
			},
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-2",
				value_number: null,
				value_boolean: true,
				value_string: null
			},
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-3",
				value_number: null,
				value_boolean: null,
				value_string: "test"
			}
		]
	};
	const database = new TimescaleDatabase(settings);

	await database.start();

	mockQuery.mockReturnValueOnce(Promise.resolve(result));

	const values = (await database.readLatestValues()) as [Value, Value, Value];

	expect(values.length).toBe(3);
	expect(values[0].deviceId).toBe("device-1");
	expect(values[0].measurementId).toBe("meas-1");
	expect(values[0].value).toBe(10);
	expect(values[0].time).toBe(date.getTime());
	expect(values[1].deviceId).toBe("device-1");
	expect(values[1].measurementId).toBe("meas-2");
	expect(values[1].value).toBe(true);
	expect(values[1].time).toBe(date.getTime());
	expect(values[2].deviceId).toBe("device-1");
	expect(values[2].measurementId).toBe("meas-3");
	expect(values[2].value).toBe("test");
	expect(values[2].time).toBe(date.getTime());
});

test("Value range can be read", async () => {
	const result = {
		rows: [
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-1",
				value_number: "10",
				value_boolean: null,
				value_string: null
			},
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-2",
				value_number: null,
				value_boolean: true,
				value_string: null
			},
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-3",
				value_number: null,
				value_boolean: null,
				value_string: "test"
			}
		]
	};
	const database = new TimescaleDatabase(settings);

	await database.start();

	mockQuery.mockReturnValueOnce(Promise.resolve(result));

	const values = (await database.readValueRange(
		"device-1",
		date.getTime() - 1000,
		date.getTime() + 1000
	)) as [Value, Value, Value];

	expect(values.length).toBe(3);
	expect(values[0].deviceId).toBe("device-1");
	expect(values[0].measurementId).toBe("meas-1");
	expect(values[0].value).toBe(10);
	expect(values[0].time).toBe(date.getTime());
	expect(values[1].deviceId).toBe("device-1");
	expect(values[1].measurementId).toBe("meas-2");
	expect(values[1].value).toBe(true);
	expect(values[1].time).toBe(date.getTime());
	expect(values[2].deviceId).toBe("device-1");
	expect(values[2].measurementId).toBe("meas-3");
	expect(values[2].value).toBe("test");
	expect(values[2].time).toBe(date.getTime());
});

test("Writes values", async () => {
	const values = [
		new Value("device-1", "meas-1", 10, date.getTime()),
		new Value("device-1", "meas-2", 11, date.getTime())
	];
	const database = new TimescaleDatabase(settings);

	await database.start();
	await database.write(values);

	expect(mockQuery).toHaveBeenCalled();
});

test("Idle connection errors are logged instead of thrown", () => {
	mockOn.mockClear();
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);

	new TimescaleDatabase(settings);

	expect(mockOn).toHaveBeenCalledWith("error", expect.any(Function));

	const onError = mockOn.mock.calls[0]?.[1] as (error: Error) => void;
	const error = new Error("connection terminated");

	expect(() => {
		onError(error);
	}).not.toThrow();
	expect(errorSpy).toHaveBeenCalledWith(
		error,
		"Idle database connection failed."
	);

	errorSpy.mockRestore();
});

test.each([
	[{ code: "ECONNREFUSED" }, "connect ECONNREFUSED", true],
	[{}, "Connection terminated unexpectedly", true],
	[{}, "timeout exceeded when trying to connect", true],
	[{ severity: "FATAL", code: "57P03" }, "starting up", true],
	[{ severity: "ERROR", code: "22007" }, "invalid timestamp", false],
	[{ code: "ERR_INVALID_ARG_TYPE" }, "invalid argument", false],
	[{}, "Invalid time value", false]
])("Recognizes an unavailable database: %j %s", (fields, message, expected) => {
	const database = new TimescaleDatabase(settings);

	expect(
		database.isUnavailableError(Object.assign(new Error(message), fields))
	).toBe(expected);
});

test("Null values are written and read", async () => {
	const database = new TimescaleDatabase(settings);
	mockQuery.mockReset();
	mockQuery.mockResolvedValueOnce(undefined);

	await database.write([new Value("device-1", "meas-1", null, 0)]);
	expect(mockQuery).toHaveBeenCalledWith(
		expect.stringMatching(/'meas-1', NULL, NULL, NULL\)?$/)
	);

	mockQuery.mockResolvedValueOnce({
		rows: [
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-1",
				value_number: null,
				value_boolean: null,
				value_string: null
			}
		]
	});
	expect(await database.readLatestValues()).toEqual([
		new Value("device-1", "meas-1", null, date.getTime())
	]);
});

test("The newest values of a measurement are read", async () => {
	const database = new TimescaleDatabase(settings);
	mockQuery.mockReset();
	mockQuery.mockResolvedValueOnce({
		rows: [
			{
				time: date.toISOString(),
				device_id: "device-1",
				measurement_id: "meas-1",
				value_number: null,
				value_boolean: true,
				value_string: null
			}
		]
	});

	expect(
		await database.readMeasurementValues("device-1", "meas-1", 0, 1, 5)
	).toEqual([new Value("device-1", "meas-1", true, date.getTime())]);
	expect(mockQuery).toHaveBeenCalledWith(
		expect.stringMatching(/measurement_id = 'meas-1'[^]*LIMIT 5$/)
	);
});

test("Values are summarized by period", async () => {
	const database = new TimescaleDatabase(settings);
	mockQuery.mockReset();
	mockQuery.mockResolvedValueOnce({
		rows: [
			{ period: "0", average: "1.5", min: "1", max: "2", count: "2" },
			{ period: "3", average: null, min: null, max: null, count: "1" }
		]
	});

	expect(
		await database.readSummary("device-1", "meas-1", 1000, 9000, 2000)
	).toEqual([
		{ time: 1000, average: 1.5, min: 1, max: 2, count: 2 },
		{ time: 7000, average: null, min: null, max: null, count: 1 }
	]);
});
