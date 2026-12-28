import type {
	Device as ShellyDevice,
	ShellyButton1V2,
	ShellyPlugS
} from "shellies";
import { expect, test, vi } from "vitest";
import IntegrationType from "../../src/constants/IntegrationType.ts";
import DeviceType from "../../src/constants/DeviceType.ts";
import MeasurementType from "../../src/constants/MeasurementType.ts";
import Device from "../../src/model/Device.js";
import Measurement from "../../src/model/Measurement.js";
import Value from "../../src/model/Value.js";
import type AssetService from "../../src/service/asset/AssetService.js";
import type DataService from "../../src/service/data/DataService.js";
import ShellyIntegration from "../../src/service/integration/shelly/ShellyIntegration.js";
import type ShellyDeviceHandler from "../../src/service/integration/shelly/devices/ShellyDeviceHandler.js";
import type IntegrationConfig from "../../src/service/integration/IntegrationConfig.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import logger from "../../src/util/logger.js";

const mockShelliesOn = vi.hoisted(() => vi.fn());
const mockShelliesStart = vi.hoisted(() => vi.fn());
const mockShelliesStop = vi.hoisted(() => vi.fn());
const mockShelliesRemoveListener = vi.hoisted(() => vi.fn());
const mockShelliesRemoveAllDevices = vi.hoisted(() => vi.fn());
vi.mock("shellies", () => ({
	default: {
		on: mockShelliesOn,
		start: mockShelliesStart,
		stop: mockShelliesStop,
		removeListener: mockShelliesRemoveListener,
		removeAllDevices: mockShelliesRemoveAllDevices
	}
}));

const mockFetch = vi.hoisted(() => vi.fn());
vi.mock("node-fetch", () => ({ default: mockFetch }));

const now = Date.now();
vi.useFakeTimers();
vi.setSystemTime(now);

const settings = {
	name: "ShellyIntegration",
	enabled: true
} satisfies IntegrationConfig;

const mockGetDevice = vi.hoisted(() => vi.fn());
const mockWrite = vi.hoisted(() => vi.fn());
const services = new ServiceLocator(
	new Map([
		[
			"AssetService",
			{
				getDevice: mockGetDevice
			} as unknown as AssetService
		],
		[
			"DataService",
			{
				write: mockWrite
			} as unknown as DataService
		]
	] as [string, ServiceBase][])
);

test("ShellyIntegration is created", () => {
	const integration = new ShellyIntegration(services, settings);

	expect(integration).not.toBe(null);
});

test("ShellyIntegration starts and stops shellies", async () => {
	const integration = new ShellyIntegration(services, settings);

	await integration.start();

	expect(mockShelliesStart).toHaveBeenCalled();

	await integration.stop();

	expect(mockShelliesStop).toHaveBeenCalled();
});

test("Stopping leaves the shared Shelly client ready for a restart", async () => {
	const integration = new ShellyIntegration(services, settings);

	await integration.start();
	integration.deviceHandlers.set("test", {} as ShellyDeviceHandler);
	await integration.stop();

	expect(mockShelliesOn).toHaveBeenCalledWith(
		"discover",
		integration.onDiscover
	);
	expect(mockShelliesRemoveListener).toHaveBeenCalledWith(
		"discover",
		integration.onDiscover
	);
	expect(mockShelliesRemoveAllDevices).toHaveBeenCalled();
	expect(integration.deviceHandlers.size).toBe(0);
});

test("ShellyIntegration starts discovery", async () => {
	const integration = new ShellyIntegration(services, settings);
	const mockShellyDevice = {
		id: "device-1",
		host: "",
		type: "SHPLG-S",
		on: (
			change: string,
			callback: (prop: string, value: number | boolean) => void
		) => {
			/* Do nothing */
		},
		power0: 10,
		relay0: true
	} as unknown as ShellyPlugS;

	mockGetDevice.mockReturnValue(
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"TestDevice",
			"icon",
			[
				new Measurement(
					"device-1",
					"relay0",
					"name",
					MeasurementType.Boolean,
					"unit",
					"icon"
				),
				new Measurement(
					"device-1",
					"power0",
					"name",
					MeasurementType.Number,
					"unit",
					"icon"
				)
			]
		)
	);

	mockShelliesOn.mockImplementation(
		(topic: string, callback: (shellyDevice: ShellyDevice) => void) => {
			callback(mockShellyDevice);
		}
	);

	mockWrite.mockReturnValue(Promise.resolve());

	const spy = vi.spyOn(integration, "onDeviceDiscovered");

	await integration.start();

	expect(spy).toHaveBeenCalledWith(mockShellyDevice);
});

test("Discovered device writes initial values and changed values", () => {
	let onValueUpdatedCallback:
		((prop: string, value: number | boolean) => void) | undefined;

	const integration = new ShellyIntegration(services, settings);
	const mockShellyDevice = {
		id: "device-1",
		host: "",
		type: "SHPLG-S",
		on: (
			change: string,
			callback: (prop: string, value: number | boolean) => void
		) => {
			onValueUpdatedCallback = callback;
		},
		power0: 10,
		relay0: true
	} as unknown as ShellyPlugS;

	mockGetDevice.mockReturnValue(
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"TestDevice",
			"icon",
			[
				new Measurement(
					"device-1",
					"relay0",
					"name",
					MeasurementType.Boolean,
					"unit",
					"icon"
				),
				new Measurement(
					"device-1",
					"power0",
					"name",
					MeasurementType.Number,
					"unit",
					"icon"
				)
			]
		)
	);

	mockWrite.mockReturnValue(Promise.resolve());

	integration.onDeviceDiscovered(mockShellyDevice);
	expect(integration.getParameters()).toEqual([
		{ name: "Discovered devices count", value: 1 }
	]);

	expect(mockWrite).toHaveBeenCalledTimes(2);
	expect(mockWrite).toHaveBeenNthCalledWith(1, [
		expect.objectContaining({
			deviceId: "device-1",
			measurementId: "relay0",
			value: true
		})
	]);
	expect(mockWrite).toHaveBeenNthCalledWith(2, [
		expect.objectContaining({
			deviceId: "device-1",
			measurementId: "power0",
			value: 10
		})
	]);

	if (onValueUpdatedCallback) {
		onValueUpdatedCallback("power0", 11);
	}

	expect(mockWrite).toHaveBeenCalledTimes(3);
	expect(mockWrite).toHaveBeenNthCalledWith(3, [
		expect.objectContaining({
			deviceId: "device-1",
			measurementId: "power0",
			value: 11
		})
	]);
});

test("Ignores discovered devices that are not configured", () => {
	const integration = new ShellyIntegration(services, settings);
	mockGetDevice.mockImplementationOnce(() => {
		throw new Error("Device not configured");
	});
	const device = {
		id: "unconfigured-device",
		type: "SHPLG-S"
	} as unknown as ShellyDevice;

	integration.onDeviceDiscovered(device);

	expect(integration.deviceHandlers.size).toBe(0);
});

test("Warns when the discovered type differs from the configured type", () => {
	const integration = new ShellyIntegration(services, settings);
	const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
	mockGetDevice.mockReturnValue(
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyButton2,
			"",
			"",
			[]
		)
	);

	expect(() => {
		integration.onDeviceDiscovered({
			id: "device-1",
			type: "SHSW-1"
		} as unknown as ShellyDevice);
	}).toThrow("No handler implemented for Shelly device type SHSW-1");
	expect(warn).toHaveBeenCalledWith(
		"Discovered Shelly device with id device-1 has type SHSW-1, but it is configured as SHBTN-2."
	);
	warn.mockRestore();
});

test("Rejects configured devices with an unsupported type", () => {
	const integration = new ShellyIntegration(services, settings);
	mockGetDevice.mockReturnValue(
		new Device(
			"device-1",
			"unknown" as IntegrationType,
			"test" as DeviceType,
			"",
			"",
			[]
		)
	);
	const unsupportedDevice = {
		id: "device-1",
		type: "SHSW-1",
		host: "localhost"
	} as unknown as ShellyDevice;

	expect(() => {
		integration.onDeviceDiscovered(unsupportedDevice);
	}).toThrow("No handler implemented for Shelly device type SHSW-1");
});

test("Routes Button 2 discovery and rejects control for missing handlers", () => {
	const integration = new ShellyIntegration(services, settings);
	const button = {
		id: "button-1",
		type: "SHBTN-2",
		host: "localhost",
		inputEventCounter0: 1,
		battery: 90,
		on: () => {
			/* Do nothing */
		}
	} as unknown as ShellyButton1V2;
	mockGetDevice.mockReturnValue(
		new Device(
			"button-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyButton2,
			"Button",
			"icon",
			[
				new Measurement(
					"button-1",
					"inputEventCounter0",
					"Input events",
					MeasurementType.Counter,
					"",
					"icon"
				),
				new Measurement(
					"button-1",
					"battery",
					"Battery",
					MeasurementType.Number,
					"%",
					"icon"
				)
			]
		)
	);
	mockWrite.mockResolvedValue(Promise.resolve());

	integration.onDeviceDiscovered(button);

	expect(integration.deviceHandlers.has(button.id)).toBe(true);
	expect(() =>
		integration.control(
			button.id,
			"inputEventCounter0",
			new Value(button.id, "inputEventCounter0", 1)
		)
	).toThrow("handler does implement control");
	expect(() =>
		integration.control(
			"missing-device",
			"relay0",
			new Value("missing-device", "relay0", true)
		)
	).toThrow("not discovered");
});

test("ShellyIntegration controls device", async () => {
	const integration = new ShellyIntegration(services, settings);
	const mockShellyDevice = {
		id: "device-1",
		type: "SHPLG-S",
		on: (
			change: string,
			callback: (prop: string, value: number | boolean) => void
		) => {
			/* Do nothing */
		},
		power0: 10,
		relay0: false,
		host: "http://test"
	} as unknown as ShellyPlugS;

	mockShelliesOn.mockImplementation(
		(topic: string, callback: (shellyDevice: ShellyDevice) => void) => {
			callback(mockShellyDevice);
		}
	);

	mockWrite.mockReturnValue(Promise.resolve());

	mockFetch.mockReturnValue({
		json: () => {
			/* Do nothing */
		}
	});

	await integration.start();

	const measurements: [Measurement, Measurement] = [
		new Measurement(
			"device-1",
			"relay0",
			"name",
			MeasurementType.Boolean,
			"unit",
			"icon"
		),
		new Measurement(
			"device-1",
			"power0",
			"name",
			MeasurementType.Number,
			"unit",
			"icon"
		)
	];
	const device = new Device(
		"device-1",
		IntegrationType.ShellyIntegration,
		DeviceType.ShellyPlugS,
		"TestDevice",
		"icon",
		measurements
	);

	mockFetch.mockResolvedValueOnce({ ok: true });
	await integration.control(
		device.id,
		measurements[0].id,
		new Value("device-1", "relay0", true)
	);

	const params = new URLSearchParams();
	params.append("turn", "on");

	expect(mockFetch).toHaveBeenLastCalledWith("http://http://test/relay/0", {
		method: "POST",
		body: params
	});

	mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
	await expect(
		integration.control(
			device.id,
			measurements[0].id,
			new Value("device-1", "relay0", false)
		)
	).rejects.toThrow("Toggling Shelly device-1 failed with status 500.");
});
