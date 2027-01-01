import { expect, test, vi } from "vitest";
import {
	ActionTrigger,
	MeasurementType,
	IntegrationType,
	DeviceType
} from "../../../shared/constants.ts";
import * as Messages from "../../src/constants/Messages.ts";
import Device from "../../src/model/Device.js";
import Measurement from "../../src/model/Measurement.js";
import Value from "../../src/model/Value.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import ScriptContext from "../../src/service/action/ScriptContext.js";
import ActionService from "../../src/service/action/ActionService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import type AssetService from "../../src/service/asset/AssetService.js";
import type ActionServiceSettings from "../../src/service/action/ActionServiceSettings.js";
import type DataService from "../../src/service/data/DataService.js";
import logger from "../../src/util/log/logger.js";

const mockGetDevices = vi.fn();
const mockReadLatestValue = vi.fn();
const mockReadLatestValues = vi.fn().mockReturnValue([]);
const mockControl = vi.fn().mockResolvedValue(undefined);
const mockDataServiceListeners = new Map<
	string,
	(deviceId: string, measurementId: string, value: Value) => void
>();

const mockDataService = {
	on(
		event: string,
		callback: (
			deviceId: string,
			measurementId: string,
			value: Value
		) => void
	) {
		mockDataServiceListeners.set(event, callback);
		return this;
	},
	readLatestValue: mockReadLatestValue,
	readLatestValues: mockReadLatestValues,
	control: mockControl
};

const services = new ServiceLocator(
	new Map([
		[
			"AssetService",
			{
				getDevices: mockGetDevices
			} as unknown as AssetService
		],
		["DataService", mockDataService as unknown as DataService]
	] as [string, ServiceBase][])
);

const settings = {} satisfies ActionServiceSettings;

function emitValueUpdated(
	deviceId: string,
	measurementId: string,
	value: number | null = 10
) {
	const callback = mockDataServiceListeners.get(Messages.VALUE_UPDATED);
	if (!callback) {
		throw new Error("Value update listener is not registered.");
	}

	callback(
		deviceId,
		measurementId,
		new Value(deviceId, measurementId, value, Date.now())
	);
}

test("ActionService is created", () => {
	const service = new ActionService(services, settings);
	expect(service).not.toBe(null);
});

test("Parses actions on start", async () => {
	const service = new ActionService(services, settings);

	mockGetDevices.mockReturnValue([
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"name",
			"icon",
			[
				new Measurement(
					"device-1",
					"id",
					"name",
					MeasurementType.String,
					"unit",
					"icon",
					false,
					undefined,
					undefined,
					[
						{
							name: "test",
							trigger: ActionTrigger.OnChange,
							script: ""
						}
					]
				)
			]
		)
	]);

	await service.start();

	expect(service.getActions().length).toBe(1);
	expect(service.getActions()[0]).toStrictEqual(
		expect.objectContaining({
			name: "test"
		})
	);

	await service.stop();
});

test("Skips actions with a syntax error in the script", async () => {
	const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
	const service = new ActionService(services, settings);

	mockGetDevices.mockReturnValue([
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"name",
			"icon",
			[
				new Measurement(
					"device-1",
					"id",
					"name",
					MeasurementType.String,
					"unit",
					"icon",
					false,
					undefined,
					undefined,
					[
						{
							name: "broken",
							trigger: ActionTrigger.OnChange,
							script: "this.("
						},
						{
							name: "valid",
							trigger: ActionTrigger.OnChange,
							script: "return;"
						}
					]
				)
			]
		)
	]);

	await service.start();

	expect(service.getActions().map((action) => action.name)).toEqual([
		"valid"
	]);
	expect(error).toHaveBeenCalledWith(
		expect.objectContaining({ action: "broken", deviceId: "device-1" }),
		'Skipped action "broken" with an invalid script.'
	);

	await service.stop();
	error.mockRestore();
});

test("Executes script that gets and controls a value", async () => {
	const service = new ActionService(services, settings);

	mockGetDevices.mockReturnValue([
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"name",
			"icon",
			[
				new Measurement(
					"device-1",
					"id",
					"name",
					MeasurementType.Number,
					"unit",
					"icon",
					false,
					undefined,
					undefined,
					[
						{
							name: "test",
							trigger: ActionTrigger.OnChange,
							script: "const value = this.getValue('device-1', 'id'); this.controlValue('device-1', 'id', value + 1);"
						}
					]
				)
			]
		)
	]);

	mockReadLatestValue.mockReturnValueOnce(
		new Value("device-1", "id", 10, Date.now())
	);

	await service.start();
	service.afterStart();

	emitValueUpdated("device-1", "id");

	expect(mockControl).toHaveBeenCalledWith(
		expect.objectContaining({
			deviceId: "device-1",
			measurementId: "id",
			value: 11
		})
	);

	await service.stop();
});

function deviceWithScript(script: string) {
	return [
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"name",
			"icon",
			[
				new Measurement(
					"device-1",
					"id",
					"name",
					MeasurementType.Number,
					"unit",
					"icon",
					false,
					undefined,
					undefined,
					[{ name: "test", trigger: ActionTrigger.OnChange, script }]
				)
			]
		)
	];
}

test("Manual execution propagates script errors and reports unknown actions", async () => {
	const service = new ActionService(services, settings);

	mockGetDevices.mockReturnValue(
		deviceWithScript("throw new Error('boom');")
	);
	await service.start();

	expect(() =>
		service.executeAction("device-1", "id", "test", ActionTrigger.OnChange)
	).toThrow("boom");
	expect(
		service.executeAction(
			"device-1",
			"id",
			"missing",
			ActionTrigger.OnChange
		)
	).toBe(false);

	await service.stop();
});

test("Value updates do not throw when a script fails", async () => {
	const service = new ActionService(services, settings);

	mockGetDevices.mockReturnValue(
		deviceWithScript("throw new Error('boom');")
	);
	await service.start();
	service.afterStart();

	expect(() => {
		emitValueUpdated("device-1", "id");
	}).not.toThrow();

	await service.stop();
});

test("Unhandled control failures in scripts are logged, not rejected", async () => {
	const service = new ActionService(services, settings);
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);
	const unhandled = vi.fn();
	process.on("unhandledRejection", unhandled);

	mockControl.mockRejectedValueOnce(new Error("offline"));
	mockGetDevices.mockReturnValue(
		deviceWithScript("this.controlValue('device-1', 'id', 1);")
	);
	await service.start();
	service.afterStart();

	emitValueUpdated("device-1", "id");
	await new Promise((resolve) => setTimeout(resolve, 0));

	expect(unhandled).not.toHaveBeenCalled();
	expect(errorSpy).toHaveBeenCalledWith(
		expect.objectContaining({ message: "offline" }),
		"Action failed to control value device-1/id."
	);

	process.off("unhandledRejection", unhandled);
	errorSpy.mockRestore();
	await service.stop();
});

test("Rejected promises returned by scripts are logged", async () => {
	const service = new ActionService(services, settings);
	const errorSpy = vi
		.spyOn(logger, "error")
		.mockImplementation(() => undefined);
	const unhandled = vi.fn();
	process.on("unhandledRejection", unhandled);

	mockGetDevices.mockReturnValue(
		deviceWithScript("return Promise.reject(new Error('async boom'));")
	);
	await service.start();
	service.afterStart();

	emitValueUpdated("device-1", "id");
	await new Promise((resolve) => setTimeout(resolve, 0));

	expect(unhandled).not.toHaveBeenCalled();
	expect(errorSpy).toHaveBeenCalledWith(
		expect.objectContaining({ message: "async boom" }),
		'Action "test" failed.'
	);

	process.off("unhandledRejection", unhandled);
	errorSpy.mockRestore();
	await service.stop();
});

test("Runs initial value actions and held value changes after start", async () => {
	const service = new ActionService(services, settings);
	const calls: string[] = [];

	mockGetDevices.mockReturnValue([
		new Device(
			"device-1",
			IntegrationType.ShellyIntegration,
			DeviceType.ShellyPlugS,
			"name",
			"icon",
			[
				new Measurement(
					"device-1",
					"id",
					"name",
					MeasurementType.Number,
					"unit",
					"icon",
					false,
					undefined,
					undefined,
					[
						{
							name: "initial",
							trigger: ActionTrigger.OnInitialValue,
							script: ""
						},
						{
							name: "change",
							trigger: ActionTrigger.OnChange,
							script: ""
						}
					]
				)
			]
		)
	]);
	mockReadLatestValues.mockReturnValue([
		new Value("device-1", "id", 10, Date.now())
	]);

	await service.start();
	for (const handler of service.getActions()) {
		handler.execute = () => {
			calls.push(handler.name);
		};
	}

	// Changes while other services are starting are held.
	emitValueUpdated("device-1", "id");
	expect(calls).toEqual([]);

	service.afterStart();
	expect(calls).toEqual(["initial", "change"]);

	emitValueUpdated("device-1", "id");
	expect(calls).toEqual(["initial", "change", "change"]);

	mockReadLatestValues.mockReturnValue([]);
	await service.stop();
});

test("Actions are not run on a null value, and scripts get it as undefined", async () => {
	const service = new ActionService(services, settings);
	mockGetDevices.mockReturnValue(deviceWithScript(""));
	mockReadLatestValues.mockReturnValue([new Value("device-1", "id", null)]);
	await service.start();
	const execute = vi.fn();
	for (const handler of service.getActions()) {
		handler.execute = execute;
	}
	service.afterStart();

	emitValueUpdated("device-1", "id", null);
	expect(execute).not.toHaveBeenCalled();
	emitValueUpdated("device-1", "id", 0);
	expect(execute).toHaveBeenCalledOnce();

	const context = new ScriptContext(services);
	mockReadLatestValue.mockReturnValueOnce(new Value("device-1", "id", null));
	expect(context.getValue("device-1", "id")).toBeUndefined();
	mockReadLatestValue.mockReturnValueOnce(new Value("device-1", "id", false));
	expect(context.getValue("device-1", "id")).toBe(false);

	mockReadLatestValues.mockReturnValue([]);
	await service.stop();
});
