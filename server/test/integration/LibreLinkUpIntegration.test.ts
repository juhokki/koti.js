import { afterEach, beforeEach, expect, test, vi } from "vitest";
import IntegrationType from "../../src/constants/IntegrationType.ts";
import MeasurementType from "../../src/constants/MeasurementType.ts";
import Value from "../../src/model/Value.ts";
import type AssetService from "../../src/service/asset/AssetService.ts";
import type DataService from "../../src/service/data/DataService.ts";
import LibreLinkUpIntegration from "../../src/service/integration/librelinkup/LibreLinkUpIntegration.ts";
import type LibreLinkUpIntegrationConfig from "../../src/service/integration/librelinkup/LibreLinkUpIntegrationConfig.ts";
import type ServiceBase from "../../src/service/ServiceBase.ts";
import ServiceLocator from "../../src/service/ServiceLocator.ts";
import logger from "../../src/util/logger.ts";

const mockReadCurrent = vi.hoisted(() => vi.fn());
const mockLibreLinkUpClient = vi.hoisted(() =>
	vi.fn(function () {
		return { readCurrent: mockReadCurrent };
	})
);
const mockGetDevicesWithIntegration = vi.hoisted(() => vi.fn());
const mockWrite = vi.hoisted(() => vi.fn());

vi.mock(
	"../../src/service/integration/librelinkup/LibreLinkUpClient.ts",
	() => ({
		default: mockLibreLinkUpClient
	})
);

const settings = {
	name: "LibreLinkUpIntegration",
	enabled: true,
	username: "test@example.com",
	password: "password",
	updateInterval: 300000
} satisfies LibreLinkUpIntegrationConfig;

const readingTime = new Date("2026-04-05T06:07:08.000Z");
const current = {
	value: 5.6,
	isHigh: false,
	isLow: true,
	trend: "FortyFiveDown",
	date: readingTime
};

const services = new ServiceLocator(
	new Map<string, ServiceBase>([
		[
			"AssetService",
			{
				getDevicesWithIntegration: mockGetDevicesWithIntegration
			} as unknown as AssetService
		],
		[
			"DataService",
			{
				write: mockWrite
			} as unknown as DataService
		]
	])
);

beforeEach(() => {
	vi.clearAllMocks();
	mockReadCurrent.mockResolvedValue(current);
	mockGetDevicesWithIntegration.mockReturnValue([
		{ id: "device-1" },
		{ id: "device-2" }
	]);
});

afterEach(() => {
	vi.useRealTimers();
});

test("writes all current reading fields to every configured device", async () => {
	const integration = new LibreLinkUpIntegration(services, settings);

	await integration.update();

	expect(mockLibreLinkUpClient).toHaveBeenCalledWith(
		settings.username,
		settings.password
	);
	expect(mockReadCurrent).toHaveBeenCalledOnce();
	expect(mockGetDevicesWithIntegration).toHaveBeenCalledWith(
		IntegrationType.LibreLinkUpIntegration
	);
	expect(mockWrite).toHaveBeenCalledWith([
		new Value("device-1", "value", current.value, readingTime.getTime()),
		new Value("device-1", "isHigh", current.isHigh, readingTime.getTime()),
		new Value("device-1", "isLow", current.isLow, readingTime.getTime()),
		new Value("device-1", "trend", current.trend, readingTime.getTime()),
		new Value(
			"device-1",
			"date",
			readingTime.toISOString(),
			readingTime.getTime()
		),
		new Value("device-2", "value", current.value, readingTime.getTime()),
		new Value("device-2", "isHigh", current.isHigh, readingTime.getTime()),
		new Value("device-2", "isLow", current.isLow, readingTime.getTime()),
		new Value("device-2", "trend", current.trend, readingTime.getTime()),
		new Value(
			"device-2",
			"date",
			readingTime.toISOString(),
			readingTime.getTime()
		)
	]);
});

test("updates immediately and on the configured interval, then stops polling", async () => {
	vi.useFakeTimers();
	const integration = new LibreLinkUpIntegration(services, settings);
	const update = vi.spyOn(integration, "update");

	await integration.start();
	expect(update).toHaveBeenCalledOnce();

	await vi.advanceTimersByTimeAsync(settings.updateInterval);
	expect(update).toHaveBeenCalledTimes(2);

	await integration.stop();
	expect(vi.getTimerCount()).toBe(0);
});

test("starts, logs a failed first fetch and keeps polling", async () => {
	vi.useFakeTimers();
	const integration = new LibreLinkUpIntegration(services, settings);
	const error = new Error("fail");
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);
	mockReadCurrent.mockRejectedValueOnce(error);

	await expect(integration.start()).resolves.toBeUndefined();
	expect(errorSpy).toHaveBeenCalledWith(
		error,
		"Failed to fetch LibreLinkUp glucose data."
	);
	expect(mockWrite).not.toHaveBeenCalled();

	await vi.advanceTimersByTimeAsync(settings.updateInterval);
	expect(mockWrite).toHaveBeenCalledOnce();

	errorSpy.mockRestore();
	await integration.stop();
});

test("writes values that match the measurement definitions", async () => {
	const integration = new LibreLinkUpIntegration(services, settings);
	const [deviceType] = LibreLinkUpIntegration.getDeviceTypes();
	const valueTypes: Record<string, string> = {
		[MeasurementType.Number]: "number",
		[MeasurementType.Boolean]: "boolean",
		[MeasurementType.String]: "string"
	};

	await integration.update();

	const [values] = mockWrite.mock.calls[0] as [Value[]];
	for (const value of values) {
		const definition = deviceType?.measurements.find(
			(measurement) => measurement.id === value.measurementId
		);
		expect(definition, value.measurementId).toBeDefined();
		expect(typeof value.value, value.measurementId).toBe(
			valueTypes[definition?.type ?? ""]
		);
	}
});
