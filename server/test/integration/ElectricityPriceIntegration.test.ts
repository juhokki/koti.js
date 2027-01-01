import { expect, vi, test, beforeEach } from "vitest";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import Value from "../../src/model/Value.js";
import ElectricityPriceIntegration from "../../src/service/integration/electricityprice/ElectricityPriceIntegration.js";
import type ElectricityPriceIntegrationConfig from "../../src/service/integration/electricityprice/ElectricityPriceIntegrationConfig.js";
import type DataService from "../../src/service/data/DataService.js";
import type AssetService from "../../src/service/asset/AssetService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import { IntegrationType } from "../../../shared/constants.ts";
import logger from "../../src/util/log/logger.js";

const mockFetch = vi.hoisted(() => vi.fn());
const mockWrite = vi.hoisted(() => vi.fn());
const mockWriteOptions = vi.hoisted(() => vi.fn());
const mockSchedule = vi.hoisted(() => vi.fn());
const mockTaskStop = vi.hoisted(() => vi.fn());

const mockGetDevicesWithIntegration = vi.hoisted(() => vi.fn());

vi.mock("node-fetch", () => ({ default: mockFetch }));
vi.mock("node-cron", () => ({ default: { schedule: mockSchedule } }));

const services = new ServiceLocator(
	new Map<string, ServiceBase>([
		[
			"DataService",
			{
				write: (values: Value[], options?: object) => {
					mockWriteOptions(options);
					return mockWrite(values) as unknown;
				}
			} as unknown as DataService
		],
		[
			"AssetService",
			{
				getDevicesWithIntegration: mockGetDevicesWithIntegration
			} as unknown as AssetService
		]
	])
);

const deviceId = "electricityprice";

const settings = {
	enabled: true,
	name: "ElectricityPriceIntegration",
	region: "FI",
	cron: "*/15 * * * *"
} satisfies ElectricityPriceIntegrationConfig;

const now = new Date(2026, 10, 3, 12, 20, 0).getTime();
vi.useFakeTimers();

// The local time with its UTC offset, as in the prices of the API.
function toDateTime(date: Date) {
	const offset = -date.getTimezoneOffset();
	const pad = (value: number) => String(value).padStart(2, "0");
	const local = new Date(date.getTime() + offset * 60_000).toISOString();
	const hours = pad(Math.floor(Math.abs(offset) / 60));
	const minutes = pad(Math.abs(offset) % 60);

	return `${local.slice(0, 19)}${offset < 0 ? "-" : "+"}${hours}:${minutes}`;
}

function entry(date: Date, price: number | null, dateTime?: string | null) {
	return {
		Rank: 1,
		DateTime: dateTime === undefined ? toDateTime(date) : dateTime,
		PriceNoTax: 0,
		PriceWithTax: price
	};
}

function mockResponse(entries: unknown[], ok = true, status = 200) {
	mockFetch.mockReturnValueOnce(
		Promise.resolve({ ok, status, json: () => entries })
	);
}

beforeEach(() => {
	vi.setSystemTime(now);
	vi.clearAllMocks();
	mockSchedule.mockReturnValue({ stop: mockTaskStop });
	mockGetDevicesWithIntegration.mockReturnValue([{ id: deviceId }]);
});

test("ElectricityPriceIntegration writes prices in cents", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	mockResponse([
		entry(new Date(2026, 10, 3, 12, 0), 0.1),
		entry(new Date(2026, 10, 3, 12, 15), 0.1234),
		entry(new Date(2026, 10, 3, 12, 30), 0.2),
		entry(new Date(2026, 10, 4, 0, 0), 0.3),
		entry(new Date(2026, 10, 4, 0, 15), 0.5)
	]);

	await integration.start();

	expect(mockFetch).toHaveBeenLastCalledWith(
		"https://api.spot-hinta.fi/TodayAndDayForward?region=FI&priceResolution=15",
		{ method: "GET" }
	);
	expect(mockSchedule).toHaveBeenCalledWith(
		settings.cron,
		expect.any(Function)
	);
	expect(mockSchedule).toHaveBeenCalledWith(
		"*/15 * * * *",
		expect.any(Function)
	);
	expect(mockGetDevicesWithIntegration).toHaveBeenCalledWith(
		IntegrationType.ElectricityPriceIntegration
	);
	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "currentPrice", 12.34),
		new Value(deviceId, "averagePriceToday", 14.11),
		new Value(deviceId, "averagePriceTomorrow", 40)
	]);
	expect(integration.getParameters()).toEqual([
		{ name: "Region", value: "FI" },
		{ name: "Schedule", value: settings.cron },
		{ name: "Last updated", value: new Date(now).toISOString() }
	]);
});

test("ElectricityPriceIntegration writes null for missing tomorrow and skips null entries", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	mockResponse([
		entry(new Date(2026, 10, 3, 12, 15), 0.1),
		entry(new Date(2026, 10, 3, 12, 30), null),
		entry(new Date(2026, 10, 3, 12, 45), 0.2, null)
	]);

	await integration.update();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "currentPrice", 10),
		new Value(deviceId, "averagePriceToday", 10),
		new Value(deviceId, "averagePriceTomorrow", null)
	]);
});

test("ElectricityPriceIntegration omits currentPrice when no slot matches", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	mockResponse([entry(new Date(2026, 10, 3, 8, 0), 0.1)]);

	await integration.update();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "averagePriceToday", 10),
		new Value(deviceId, "averagePriceTomorrow", null)
	]);
});

test("ElectricityPriceIntegration updates current price on cached bucket changes", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	mockResponse([
		entry(new Date(2026, 10, 3, 12, 15), 0.1),
		entry(new Date(2026, 10, 3, 12, 30), 0.2)
	]);

	await integration.start();
	mockWrite.mockClear();
	vi.setSystemTime(new Date(2026, 10, 3, 12, 30, 0));

	await integration.updateCurrentPrice();

	expect(mockFetch).toHaveBeenCalledTimes(1);
	expect(mockWrite).toHaveBeenCalledWith([
		new Value(deviceId, "currentPrice", 20)
	]);

	await integration.updateCurrentPrice();
	expect(mockWrite).toHaveBeenCalledTimes(1);
});

test("ElectricityPriceIntegration writes values to every device of the type", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	mockGetDevicesWithIntegration.mockReturnValue([{ id: "a" }, { id: "b" }]);
	mockResponse([entry(new Date(2026, 10, 3, 12, 15), 0.1)]);

	await integration.update();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value("a", "currentPrice", 10),
		new Value("a", "averagePriceToday", 10),
		new Value("a", "averagePriceTomorrow", null),
		new Value("b", "currentPrice", 10),
		new Value("b", "averagePriceToday", 10),
		new Value("b", "averagePriceTomorrow", null)
	]);
});

test("ElectricityPriceIntegration throws on failed response", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	mockResponse([], false, 404);

	await expect(integration.update()).rejects.toThrow("status 404");
	expect(mockWrite).not.toHaveBeenCalled();
});

test("ElectricityPriceIntegration updates on schedule", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	const spy = vi
		.spyOn(integration, "update")
		.mockImplementation(() => Promise.resolve());

	await integration.start();

	const callback = mockSchedule.mock.calls[0]?.[1] as () => void;
	callback();

	expect(spy).toHaveBeenCalledTimes(2);
});

test("ElectricityPriceIntegration logs scheduled update failure", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	const spy = vi
		.spyOn(integration, "update")
		.mockResolvedValueOnce()
		.mockRejectedValueOnce(new Error("fail"));

	await integration.start();

	const callback = mockSchedule.mock.calls[0]?.[1] as () => void;
	callback();
	await vi.advanceTimersByTimeAsync(0);

	expect(spy).toHaveBeenCalledTimes(2);
});

test("ElectricityPriceIntegration stop stops the task", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	await integration.stop();
	expect(mockTaskStop).not.toHaveBeenCalled();

	integration.task = { stop: mockTaskStop } as never;
	await integration.stop();

	expect(mockTaskStop).toHaveBeenCalled();
});

test("ElectricityPriceIntegration starts and logs when the first fetch fails", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);

	mockResponse([], false, 500);

	await expect(integration.start()).resolves.toBeUndefined();

	expect(errorSpy).toHaveBeenCalledWith(
		expect.any(Error),
		"Failed to fetch electricity prices."
	);
	expect(integration.task).toBeDefined();
	expect(integration.lastUpdated).toBeUndefined();

	errorSpy.mockRestore();
	await integration.stop();
});

test("Throws error when control is not implemented", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);

	await expect(() =>
		integration.control("1", "2", new Value("1", "1", 1))
	).rejects.toThrow();
});

test("Days are the days of the price area, not of the server", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	const slot = (dateTime: string, price: number) =>
		entry(new Date(), price, dateTime);

	// 00:20 on the 4th in the price area, 10 hours ahead of UTC.
	vi.setSystemTime(new Date("2026-11-03T14:20:00Z"));
	mockResponse([
		slot("2026-11-03T23:45:00+10:00", 0.9),
		slot("2026-11-04T00:15:00+10:00", 0.1),
		slot("2026-11-04T23:45:00+10:00", 0.3),
		slot("2026-11-05T00:00:00+10:00", 0.4)
	]);

	await integration.update();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "currentPrice", 10),
		new Value(deviceId, "averagePriceToday", 20),
		new Value(deviceId, "averagePriceTomorrow", 40)
	]);
});

test("The average prices change at midnight", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	mockResponse([
		entry(new Date(2026, 10, 3, 12, 15), 0.1),
		entry(new Date(2026, 10, 4, 0, 0), 0.3),
		entry(new Date(2026, 10, 4, 0, 15), 0.5)
	]);
	await integration.update();
	mockWrite.mockClear();

	vi.setSystemTime(new Date(2026, 10, 4, 0, 0, 0));
	await integration.updateCurrentPrice();

	expect(mockWrite).toHaveBeenCalledExactlyOnceWith([
		new Value(deviceId, "currentPrice", 30),
		new Value(deviceId, "averagePriceToday", 40),
		new Value(deviceId, "averagePriceTomorrow", null)
	]);
	expect(mockWriteOptions).toHaveBeenLastCalledWith({ allowNull: true });

	// Tomorrow is known again after the next fetch.
	vi.setSystemTime(new Date(2026, 10, 4, 0, 15, 0));
	mockResponse([
		entry(new Date(2026, 10, 4, 0, 15), 0.5),
		entry(new Date(2026, 10, 5, 0, 0), 0.6)
	]);
	await integration.update();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "currentPrice", 50),
		new Value(deviceId, "averagePriceToday", 50),
		new Value(deviceId, "averagePriceTomorrow", 60)
	]);
});

test("A failed fetch is retried with the current price updates", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);
	mockResponse([], false, 500);
	await integration.start();
	const onQuarter = mockSchedule.mock.calls[1]?.[1] as () => void;

	mockResponse([entry(new Date(2026, 10, 3, 12, 15), 0.1)]);
	onQuarter();
	await vi.advanceTimersByTimeAsync(0);

	expect(mockFetch).toHaveBeenCalledTimes(2);
	expect(mockWrite).toHaveBeenCalledExactlyOnceWith([
		new Value(deviceId, "currentPrice", 10),
		new Value(deviceId, "averagePriceToday", 10),
		new Value(deviceId, "averagePriceTomorrow", null)
	]);

	onQuarter();
	await vi.advanceTimersByTimeAsync(0);
	expect(mockFetch).toHaveBeenCalledTimes(2);

	errorSpy.mockRestore();
});

test("The averages are null when the prices have run out", async () => {
	const integration = new ElectricityPriceIntegration(services, settings);
	mockResponse([entry(new Date(2026, 10, 3, 12, 15), 0.1)]);
	await integration.update();

	vi.setSystemTime(new Date(2026, 10, 4, 0, 0, 0));
	await integration.updateCurrentPrice();

	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value(deviceId, "averagePriceToday", null),
		new Value(deviceId, "averagePriceTomorrow", null)
	]);
});
