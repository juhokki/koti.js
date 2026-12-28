import { expect, test, vi } from "vitest";
import * as Messages from "../../src/constants/Messages.js";
import {
	DeviceOnlineStatus,
	IntegrationType,
	DeviceType,
	MeasurementType
} from "../../../shared/constants.ts";
import type { DeviceConfig } from "../../../shared/config.ts";
import IntegrationService from "../../src/service/integration/IntegrationService.ts";
import ConfigChangedError from "../../src/service/asset/ConfigChangedError.js";
import AssetService from "../../src/service/asset/AssetService.js";
import type AssetServiceSettings from "../../src/service/asset/AssetServiceSettings.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";

const mockReadFileSync = vi.hoisted(() => vi.fn());
const mockWriteFileSync = vi.hoisted(() => vi.fn());
const mockCopyFileSync = vi.hoisted(() => vi.fn());

vi.mock("../../src/util/FileUtil.js", () => ({
	readConfigFile: () => JSON.parse(mockReadFileSync() as string) as unknown,
	backupConfigFile: (file: string) => {
		mockCopyFileSync(file, `${file}.bak`);
	},
	restoreConfigFile: (file: string) => {
		mockCopyFileSync(`${file}.bak`, file);
	},
	writeConfigFile: mockWriteFileSync
}));

const services = new ServiceLocator();

const emptyService = () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	return new AssetService(services, settings);
};

const settings = {
	assetsFile: "./assets.json",
	devicesFile: "./devices.json"
} satisfies AssetServiceSettings;

test("AssetService is created", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));

	const service = new AssetService(services, settings);

	expect(service).not.toBe(null);
});

test("Builds assets", async () => {
	const assetsConfig = [
		{
			id: "test-asset",
			name: "Test asset",
			icon: "test-icon",
			links: [],
			devices: ["test-device"],
			summary: {
				devices: [
					{
						id: "test-device",
						name: "Custom name",
						measurements: ["1-768-7"]
					}
				]
			}
		}
	];
	const devicesConfig = [
		{
			id: "test-device",
			name: "Test device",
			integration: IntegrationType.MatterIntegration,
			type: "MatterLight",
			icon: "test-icon",
			measurements: [
				{
					id: "1-768-7",
					name: "Test"
				}
			]
		}
	];

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(devicesConfig));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(assetsConfig));

	const service = new AssetService(services, settings);

	await service.start();

	const assets = service.getAssets();

	expect(assets).toStrictEqual([
		expect.objectContaining({
			id: "test-asset",
			name: "Test asset",
			icon: "test-icon",
			links: [],
			deviceIds: ["test-device"]
		})
	]);
	expect(assets[0]).not.toHaveProperty("devices");
	expect(service.getDevice("test-device").measurements[0]?.steps).toEqual([
		153, 250, 370
	]);
	expect(assets[0]?.summary?.devices[0]?.deviceId).toBe("test-device");
	expect(assets[0]?.summary?.devices[0]?.displayName).toBe("Custom name");
	expect(assets[0]?.summary?.devices[0]?.measurementIds).toEqual(["1-768-7"]);
});

test("Throws on unknown summary device", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			{
				id: "summary-asset",
				name: "Summary asset",
				icon: "test-icon",
				devices: [],
				summary: {
					devices: [
						{
							id: "missing-device",
							name: "Missing device",
							measurements: []
						}
					]
				}
			}
		])
	);

	expect(() => new AssetService(services, settings)).toThrow(
		'Device "missing-device" not found.'
	);
});

test("Throws on unknown summary measurement", () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			{
				id: "test-device",
				name: "Test device",
				integration: IntegrationType.MatterIntegration,
				type: "MatterLight",
				icon: "test-icon",
				measurements: []
			}
		])
	);
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			{
				id: "summary-asset",
				name: "Summary asset",
				icon: "test-icon",
				devices: [],
				summary: {
					devices: [
						{
							id: "test-device",
							name: "Test device",
							measurements: ["missing-measurement"]
						}
					]
				}
			}
		])
	);

	expect(() => new AssetService(services, settings)).toThrow(
		'Measurement "missing-measurement" not found.'
	);
});

test.each([
	{
		devices: ["missing-device"],
		summary: undefined,
		error: 'Device "missing-device" not found.'
	},
	{
		devices: [],
		summary: {
			devices: [
				{ id: "missing-device", name: "Missing", measurements: [] }
			]
		},
		error: 'Device "missing-device" not found.'
	},
	{
		devices: [],
		summary: {
			devices: [
				{
					id: "test-device",
					name: "Test",
					measurements: ["missing-measurement"]
				}
			]
		},
		error: 'Measurement "missing-measurement" not found.'
	}
])(
	"Rejects unresolved asset references: $error",
	({ devices, summary, error }) => {
		const service = emptyService();

		expect(() =>
			service.build(
				[
					{
						id: "test-device",
						name: "Test",
						integration: IntegrationType.MatterIntegration,
						type: DeviceType.MatterLight,
						icon: "test-icon",
						measurements: []
					}
				],
				[{ id: "root", name: "Root", icon: "home", devices, summary }]
			)
		).toThrow(error);
	}
);

test("Finds asset, device and measurement", async () => {
	const assetsConfig = [
		{
			id: "test-asset",
			name: "Test asset",
			icon: "test-icon",
			devices: ["test-device"]
		}
	];
	const devicesConfig = [
		{
			id: "test-device",
			name: "Test device",
			integration: IntegrationType.MatterIntegration,
			type: "MatterLight",
			icon: "test-icon",
			measurements: [
				{
					id: "1-768-7",
					name: "Test"
				}
			]
		}
	];

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(devicesConfig));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(assetsConfig));

	const service = new AssetService(services, settings);

	await service.start();

	expect(service.getAsset("test-asset")).toMatchObject({ links: [] });
	expect(service.getAsset("test-asset").id).toBe("test-asset");
	expect(service.getDevices().length).toBe(1);
	expect(
		service.getDevicesWithIntegration(IntegrationType.MatterIntegration)
			.length
	).toBe(1);
	expect(service.getDevice("test-device").id).toBe("test-device");
	expect(service.getAsset("test-asset").deviceIds).toContain("test-device");
	expect(service.getDeviceMeasurements("test-device")).toStrictEqual([
		expect.objectContaining({ id: "1-768-7" })
	]);
	expect(service.getMeasurements().length).toBe(1);
	expect(service.getMeasurement("test-device", "1-768-7").id).toBe("1-768-7");
});

test("Enables and disables device measurement", async () => {
	const assetsConfig = [
		{
			id: "test-asset",
			name: "Test asset",
			icon: "test-icon",
			devices: ["test-device"]
		}
	];
	const devicesConfig = [
		{
			id: "test-device",
			name: "Test device",
			integration: IntegrationType.MatterIntegration,
			type: "MatterLight",
			icon: "test-icon",
			measurements: [
				{
					id: "1-768-7",
					name: "Test"
				}
			]
		}
	];

	const mockEmit = vi.fn();

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(devicesConfig));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(assetsConfig));

	const service = new AssetService(services, settings);

	service.on(Messages.MEASUREMENT_UPDATED, mockEmit);

	await service.start();

	const measurement = service.getMeasurement("test-device", "1-768-7");

	expect(measurement.getDisabled()).toBe(false);

	service.setDeviceMeasurementDisabledStatus("test-device", "1-768-7", true);

	expect(measurement.getDisabled()).toBe(true);
	expect(mockEmit).toHaveBeenLastCalledWith("test-device", "1-768-7");

	service.setDeviceMeasurementDisabledStatus("test-device", "1-768-7", false);

	expect(measurement.getDisabled()).toBe(false);
	expect(mockEmit).toHaveBeenLastCalledWith("test-device", "1-768-7");

	expect(mockEmit).toHaveBeenCalledTimes(2);
});

test("Enables and disables device online status", async () => {
	const assetsConfig = [
		{
			id: "test-asset",
			name: "Test asset",
			icon: "test-icon",
			devices: ["test-device"]
		}
	];
	const devicesConfig = [
		{
			id: "test-device",
			name: "Test device",
			integration: IntegrationType.MatterIntegration,
			type: "MatterLight",
			icon: "test-icon",
			measurements: [
				{
					id: "1-768-7",
					name: "Test"
				}
			]
		}
	];

	const mockEmit = vi.fn();

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(devicesConfig));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(assetsConfig));

	const service = new AssetService(services, settings);

	service.on(Messages.DEVICE_UPDATED, mockEmit);

	await service.start();

	const device = service.getDevice("test-device");

	expect(device.getOnlineStatus()).toBe(DeviceOnlineStatus.UNKNOWN);

	service.setDeviceOnlineStatus("test-device", DeviceOnlineStatus.ONLINE);

	expect(device.getOnlineStatus()).toBe(DeviceOnlineStatus.ONLINE);
	expect(mockEmit).toHaveBeenLastCalledWith("test-device");

	service.setDeviceOnlineStatus("test-device", DeviceOnlineStatus.OFFLINE);

	expect(device.getOnlineStatus()).toBe(DeviceOnlineStatus.OFFLINE);
	expect(mockEmit).toHaveBeenLastCalledWith("test-device");

	expect(mockEmit).toHaveBeenCalledTimes(2);
});

const assetConfig = (id: string, links: string[] = []) => ({
	id,
	name: id,
	icon: "test-icon",
	links,
	devices: []
});

test("Allows asset with multiple parents", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			assetConfig("a", ["c"]),
			assetConfig("b", ["c"]),
			assetConfig("c")
		])
	);

	const service = new AssetService(services, settings);

	expect(service.getAssets().length).toBe(3);
});

test("Throws on unknown linked asset", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([assetConfig("a", ["missing"])])
	);

	expect(() => new AssetService(services, settings)).toThrow(
		'Linked asset "missing" of asset "a" not found.'
	);
});

test("Throws on duplicate asset id", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([assetConfig("a"), assetConfig("a")])
	);

	expect(() => new AssetService(services, settings)).toThrow(
		"Duplicate asset id found"
	);
});

test("Throws on asset cycle", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([assetConfig("a", ["b"]), assetConfig("b", ["a"])])
	);

	expect(() => new AssetService(services, settings)).toThrow(
		"Asset cycle found"
	);
});

test("Defaults missing links and summary", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([{ id: "a", name: "a", icon: "test-icon", devices: [] }])
	);

	const [asset] = new AssetService(services, settings).getAssets();

	expect(asset).toEqual(
		expect.objectContaining({ links: [], deviceIds: [], summary: null })
	);
});

test("Rejects unknown assigned device IDs before publishing assets", () => {
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			{ ...assetConfig("root"), devices: ["missing-device"] }
		])
	);
	expect(() => new AssetService(services, settings)).toThrow(
		'Device "missing-device" not found.'
	);
});

const plugConfig = (measurements: object[]) =>
	({
		id: "plug",
		integration: IntegrationType.ShellyIntegration,
		type: DeviceType.ShellyPlugS,
		name: "Plug",
		icon: "plug",
		measurements
	}) as unknown as DeviceConfig;

test("Builds measurements from the device type of the integration", () => {
	const alarm = { name: "Liian suuri", type: "value.upper-limit", limit: 1 };
	const device = emptyService().createDevice(
		plugConfig([
			{ id: "relay0" },
			{ id: "power0", name: "Kulutus", alarms: [alarm] }
		])
	);

	expect(device.integration).toBe(IntegrationType.ShellyIntegration);
	expect(device.type).toBe(DeviceType.ShellyPlugS);
	expect(device.measurements).toStrictEqual([
		expect.objectContaining({
			deviceId: "plug",
			id: "relay0",
			name: "State",
			type: MeasurementType.Boolean,
			icon: "power_settings_new",
			controllable: true
		}),
		expect.objectContaining({
			id: "power0",
			name: "Kulutus",
			type: MeasurementType.Number,
			unit: "W",
			controllable: false,
			alarms: [alarm]
		})
	]);
});

test("Allows turning measurement control off but not on", () => {
	const service = emptyService();

	expect(
		service.createDevice(
			plugConfig([{ id: "relay0", controllable: false }])
		).measurements[0]?.controllable
	).toBe(false);
	expect(() =>
		service.createDevice(plugConfig([{ id: "power0", controllable: true }]))
	).toThrow(
		'Invalid configuration for device "plug": measurement "power0" cannot be controllable.'
	);
});

test("Rejects unknown integrations, device types and measurements", () => {
	const service = emptyService();

	expect(() =>
		service.createDevice({
			...plugConfig([]),
			integration: "ShellyIntegrationX" as IntegrationType
		})
	).toThrow('unknown integration "ShellyIntegrationX"');
	expect(() =>
		service.createDevice({
			...plugConfig([]),
			type: "SHSW-1" as DeviceType
		})
	).toThrow(
		'unknown device type "SHSW-1" for integration "ShellyIntegration"'
	);
	expect(() =>
		service.createDevice(plugConfig([{ id: "temperature" }]))
	).toThrow('unknown measurement "temperature" for device type "SHPLG-S"');
	expect(() =>
		service.createDevice(plugConfig([{ id: "relay0" }, { id: "relay0" }]))
	).toThrow('duplicate measurement "relay0"');
});

test("Old device configuration with the integration in type is rejected", () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify([
			{
				id: "plug",
				type: "ShellyIntegration",
				name: "Plug",
				icon: "plug",
				measurements: []
			}
		])
	);
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));

	expect(() => new AssetService(services, settings)).toThrow(
		'Invalid configuration for device "plug": missing "integration". "type" is the device type of the integration.'
	);
});

test("Device types of each integration have unique types and measurement IDs", () => {
	for (const integration of Object.values(IntegrationType)) {
		const definitions = IntegrationService.getDeviceTypes(integration);
		const types = definitions.map(({ type }) => type);
		expect(new Set(types).size).toBe(types.length);
		for (const { measurements } of definitions) {
			const ids = measurements.map(({ id }) => id);
			expect(new Set(ids).size).toBe(ids.length);
		}
	}
	expect(
		Object.values(IntegrationType).flatMap((integration) =>
			IntegrationService.getDeviceTypes(integration).map(
				({ type }) => type
			)
		)
	).toEqual(expect.arrayContaining(Object.values(DeviceType)));
});

const lampConfig = (actions: object[] = []) =>
	({
		id: "lamp",
		integration: IntegrationType.MatterIntegration,
		type: DeviceType.MatterLight,
		name: "Lamp",
		icon: "lightbulb",
		measurements: [{ id: "1-6-0", name: "Tila", actions }]
	}) as unknown as DeviceConfig;

const lampWith = (items: object) =>
	({
		...lampConfig(),
		measurements: [{ id: "1-6-0", ...items }]
	}) as unknown as DeviceConfig;

const roomConfig = {
	id: "room",
	name: "Room",
	icon: "home",
	devices: ["lamp"],
	summary: {
		devices: [{ id: "lamp", name: "Lamp", measurements: ["1-6-0"] }]
	}
};

test("Saves devices and assets with backups and restarts", () => {
	const restartServices = new ServiceLocator();
	const requestRestart = vi
		.spyOn(restartServices, "requestRestart")
		.mockImplementation(() => undefined);
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	const service = new AssetService(restartServices, settings);
	mockCopyFileSync.mockClear();
	mockWriteFileSync.mockClear();

	const devices = [
		lampConfig([{ name: "Log", trigger: "onChange", script: "return 1;" }])
	];
	service.saveConfig(devices, [roomConfig], service.version);

	expect(mockCopyFileSync.mock.calls).toEqual([
		["./devices.json", "./devices.json.bak"],
		["./assets.json", "./assets.json.bak"]
	]);
	expect(mockWriteFileSync.mock.calls).toEqual([
		["./devices.json", JSON.stringify(devices, null, "\t")],
		["./assets.json", JSON.stringify([roomConfig], null, "\t")]
	]);
	expect(requestRestart).toHaveBeenCalledOnce();
	// The running configuration changes only after the restart.
	expect(service.getDevices()).toEqual([]);
});

test.each([
	{
		name: "unknown measurement",
		devices: [
			{
				...lampConfig(),
				measurements: [{ id: "missing" }]
			}
		],
		assets: [],
		error: 'unknown measurement "missing"',
		code: "unknownMeasurement",
		values: { device: "lamp", measurement: "missing", type: "MatterLight" }
	},
	{
		name: "missing asset device",
		devices: [],
		assets: [roomConfig],
		error: 'Device "lamp" not found.',
		code: "deviceNotFound",
		values: { device: "lamp" }
	},
	{
		name: "duplicate device",
		devices: [lampConfig(), lampConfig()],
		assets: [],
		error: "Duplicate device id found",
		code: "duplicateDeviceId",
		values: {}
	},
	{
		name: "script syntax error",
		devices: [
			lampConfig([
				{ name: "Broken", trigger: "onChange", script: "if (" }
			])
		],
		assets: [],
		error: /Invalid script \(.+\) in action "Broken" of "lamp\/1-6-0"/,
		code: "actionScriptSyntaxError",
		values: {
			name: "Broken",
			place: "lamp/1-6-0",
			value: expect.stringMatching(/.+/) as string
		}
	},
	{
		name: "invalid cron expression",
		devices: [
			{
				...lampConfig(),
				measurements: [
					{
						id: "1-6-0",
						schedules: [
							{
								name: "Morning",
								type: "cron",
								options: { expression: "not a cron" },
								value: true
							}
						]
					}
				]
			} as unknown as DeviceConfig
		],
		assets: [],
		error: 'Invalid cron expression in schedule "Morning" of "lamp/1-6-0".',
		code: "invalidCronExpression",
		values: { name: "Morning", place: "lamp/1-6-0", value: "" }
	},
	{
		name: "unknown action trigger",
		devices: [
			lampConfig([{ name: "Log", trigger: "onchange", script: "" }])
		],
		assets: [],
		error: 'Invalid trigger "onchange" in action "Log" of "lamp/1-6-0".',
		code: "invalidActionTrigger",
		values: { name: "Log", place: "lamp/1-6-0", value: "onchange" }
	},
	{
		name: "missing script",
		devices: [lampConfig([{ name: "Log", trigger: "onChange" }])],
		assets: [],
		error: 'Invalid script in action "Log" of "lamp/1-6-0".',
		code: "invalidActionScript",
		values: { name: "Log", place: "lamp/1-6-0", value: "" }
	},
	{
		name: "unknown alarm type",
		devices: [lampWith({ alarms: [{ name: "Hot", type: "x", limit: 1 }] })],
		assets: [],
		error: 'Invalid type "x" in alarm "Hot" of "lamp/1-6-0".',
		code: "invalidAlarmType",
		values: { name: "Hot", place: "lamp/1-6-0", value: "x" }
	},
	{
		name: "alarm without a limit",
		devices: [lampWith({ alarms: [{ name: "Old", type: "stale" }] })],
		assets: [],
		error: 'Invalid limit "undefined" in alarm "Old" of "lamp/1-6-0".',
		code: "invalidAlarmLimit",
		values: { name: "Old", place: "lamp/1-6-0", value: "undefined" }
	},
	...[-1, "60000"].map((minInterval) => ({
		name: `alarm with the interval ${JSON.stringify(minInterval)}`,
		devices: [
			lampWith({
				alarms: [{ name: "Old", type: "stale", limit: 1, minInterval }]
			})
		],
		assets: [],
		error: `Invalid minInterval "${String(minInterval)}" in alarm "Old" of "lamp/1-6-0".`,
		code: "invalidAlarmMinInterval",
		values: { name: "Old", place: "lamp/1-6-0", value: String(minInterval) }
	})),
	{
		name: "unknown schedule type",
		devices: [lampWith({ schedules: [{ name: "Dusk", type: "moon" }] })],
		assets: [],
		error: 'Invalid type "moon" in schedule "Dusk" of "lamp/1-6-0".',
		code: "invalidScheduleType",
		values: { name: "Dusk", place: "lamp/1-6-0", value: "moon" }
	},
	{
		name: "sun schedule without a location",
		devices: [
			lampWith({
				schedules: [
					{
						name: "Dusk",
						type: "suncalc",
						options: { property: "sunset" }
					}
				]
			})
		],
		assets: [],
		error: 'Invalid location in schedule "Dusk" of "lamp/1-6-0".',
		code: "invalidLocation",
		values: { name: "Dusk", place: "lamp/1-6-0", value: "" }
	},
	{
		name: "unknown sun time",
		devices: [
			lampWith({
				schedules: [
					{
						name: "Dusk",
						type: "suncalc",
						options: { lat: 60, lng: 25, property: "sundown" }
					}
				]
			})
		],
		assets: [],
		error: 'Invalid sun time "sundown" in schedule "Dusk" of "lamp/1-6-0".',
		code: "invalidSunTime",
		values: { name: "Dusk", place: "lamp/1-6-0", value: "sundown" }
	}
])(
	"Rejects saving with $name without writing",
	({ devices, assets, error, code, values }) => {
		const restartServices = new ServiceLocator();
		const requestRestart = vi.spyOn(restartServices, "requestRestart");
		mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
		mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
		const service = new AssetService(restartServices, settings);
		mockCopyFileSync.mockClear();
		mockWriteFileSync.mockClear();

		const save = () => {
			service.saveConfig(devices, assets, service.version);
		};
		expect(save).toThrow(error);
		expect(save).toThrow(expect.objectContaining({ code, values }));
		expect(mockCopyFileSync).not.toHaveBeenCalled();
		expect(mockWriteFileSync).not.toHaveBeenCalled();
		expect(requestRestart).not.toHaveBeenCalled();
	}
);

test("Saves turned off control only for controllable measurements", () => {
	const restartServices = new ServiceLocator();
	vi.spyOn(restartServices, "requestRestart").mockImplementation(
		() => undefined
	);
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	const service = new AssetService(restartServices, settings);
	mockWriteFileSync.mockClear();

	service.saveConfig(
		[
			plugConfig([
				{ id: "relay0", controllable: false },
				{ id: "power0", controllable: false }
			])
		],
		[],
		service.version
	);

	expect(JSON.parse(mockWriteFileSync.mock.calls[0]?.[1] as string)).toEqual([
		expect.objectContaining({
			measurements: [
				{ id: "relay0", controllable: false },
				{ id: "power0" }
			]
		})
	]);
});

test("Restores the previous configuration from the backups", () => {
	const service = emptyService();
	mockCopyFileSync.mockClear();

	service.restoreConfig();

	expect(mockCopyFileSync.mock.calls).toEqual([
		["./devices.json.bak", "./devices.json"],
		["./assets.json.bak", "./assets.json"]
	]);
});

test("Saves valid alarms and sun schedules", () => {
	const service = emptyService();
	mockWriteFileSync.mockClear();

	service.saveConfig(
		[
			lampWith({
				alarms: [
					{
						name: "Old",
						type: "stale",
						limit: 1000,
						minInterval: 60000
					}
				],
				schedules: [
					{
						name: "Dusk",
						type: "suncalc",
						options: { lat: 60, lng: 25, property: "sunset" },
						value: true
					}
				]
			})
		],
		[],
		service.version
	);

	expect(mockWriteFileSync).toHaveBeenCalledTimes(2);
});

test("Restores both files when the second one cannot be written", () => {
	const restartServices = new ServiceLocator();
	const requestRestart = vi.spyOn(restartServices, "requestRestart");
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
	const service = new AssetService(restartServices, settings);
	mockCopyFileSync.mockClear();
	mockWriteFileSync
		.mockImplementationOnce(() => undefined)
		.mockImplementationOnce(() => {
			throw new Error("No space left on device");
		});

	expect(() => {
		service.saveConfig([lampConfig()], [roomConfig], service.version);
	}).toThrow("No space left on device");
	expect(mockCopyFileSync.mock.calls.slice(2)).toEqual([
		["./devices.json.bak", "./devices.json"],
		["./assets.json.bak", "./assets.json"]
	]);
	expect(requestRestart).not.toHaveBeenCalled();
});

test("Rejects a save based on another version of the configuration", () => {
	const createService = (devices: DeviceConfig[]) => {
		mockReadFileSync.mockReturnValueOnce(JSON.stringify(devices));
		mockReadFileSync.mockReturnValueOnce(JSON.stringify([]));
		return new AssetService(new ServiceLocator(), settings);
	};
	const before = createService([]);
	const after = createService([lampConfig()]);
	mockWriteFileSync.mockClear();

	expect(after.version).not.toBe(before.version);
	expect(createService([]).version).toBe(before.version);
	expect(() => {
		after.saveConfig([], [], before.version);
	}).toThrow(ConfigChangedError);
	expect(mockWriteFileSync).not.toHaveBeenCalled();
});
