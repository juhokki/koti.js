import express, {
	type NextFunction,
	type Request,
	type Response
} from "express";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { expect, test, vi } from "vitest";
import Disk from "../../src/model/Disk.js";
import Value from "../../src/model/Value.js";
import type AlarmService from "../../src/service/alarm/AlarmService.js";
import type DataService from "../../src/service/data/DataService.js";
import getApiRouter from "../../src/service/http/routes/api/index.js";
import { IntegrationType } from "../../../shared/constants.ts";
import ConfigChangedError from "../../src/service/asset/ConfigChangedError.js";
import ConfigError from "../../src/service/asset/ConfigError.js";
import IntegrationService from "../../src/service/integration/IntegrationService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import type SystemService from "../../src/service/system/SystemService.js";
import type UserService from "../../src/service/user/UserService.js";

const mockGetDisk = vi.fn();
const mockWrite = vi.fn();
const mockControl = vi.fn();
const mockGetEnabledIntegrations = vi.fn();
const mockGetIntegrationParameters = vi.fn();
const mockGetServiceParameters = vi.fn();
const mockReadDeviceValues = vi.fn();
const mockSaveConfig = vi.fn();

const services = new ServiceLocator(
	new Map([
		["UserService", {} as unknown as UserService],
		[
			"AssetService",
			{ saveConfig: mockSaveConfig } as unknown as ServiceBase
		],
		["AlarmService", {} as unknown as AlarmService],
		["RecipeService", {} as unknown as ServiceBase],
		[
			"DataService",
			{
				control: mockControl,
				readDeviceValues: mockReadDeviceValues
			} as unknown as DataService
		],
		[
			"SystemService",
			{
				getDisk: mockGetDisk,
				getUptime: () => 1
			} as unknown as SystemService
		],
		[
			"IntegrationService",
			{
				get: () => ({
					write: mockWrite
				}),
				getEnabledIntegrations: mockGetEnabledIntegrations,
				getIntegrationParameters: mockGetIntegrationParameters
			} as unknown as SystemService
		],
		[
			"TestService",
			{
				getParameters: mockGetServiceParameters
			} as unknown as ServiceBase
		]
	] as [string, ServiceBase][])
);

// The API is behind authentication, which sets the user.
function asAdmin(req: Request, res: Response, next: NextFunction) {
	Object.assign(req, { user: { username: "test", role: "admin" } });
	next();
}

test("Gets system info", async () => {
	const disk = new Disk(1000, 50);
	const app = express();

	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));

	mockGetDisk.mockReturnValueOnce(Promise.resolve(disk));
	mockGetEnabledIntegrations.mockReturnValueOnce(["RestApiIntegration"]);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).get("/system");

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual(
		expect.objectContaining({
			integrations: ["RestApiIntegration"],
			services: services.getNames(),
			disk: {
				size: disk.getSize(),
				free: disk.getFree()
			}
		})
	);
});

test("Gets service parameters", async () => {
	const app = express();

	app.use(asAdmin, getApiRouter(services));

	mockGetServiceParameters.mockReturnValueOnce([{ name: "Count", value: 1 }]);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).get(
		"/system/service?name=TestService"
	);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual({
		name: "TestService",
		parameters: [{ name: "Count", value: 1 }]
	});
});

test("Service info requires name and registered service", async () => {
	const app = express();

	app.use(asAdmin, getApiRouter(services));

	// eslint-disable-next-line
	const missing = await (request(app) as TestAgent).get("/system/service");
	// eslint-disable-next-line
	const unknown = await (request(app) as TestAgent).get(
		"/system/service?name=Nope"
	);

	expect(missing.status).toBe(400);
	expect(unknown.status).toBe(404);
});

test("Gets integration parameters", async () => {
	const app = express();

	app.use(asAdmin, getApiRouter(services));

	mockGetEnabledIntegrations.mockReturnValue(["RestApiIntegration"]);
	mockGetIntegrationParameters.mockReturnValueOnce([
		{ name: "Count", value: 1 }
	]);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).get(
		"/system/integration?name=RestApiIntegration"
	);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual({
		name: "RestApiIntegration",
		parameters: [{ name: "Count", value: 1 }]
	});
});

test("Integration info requires name and enabled integration", async () => {
	const app = express();

	app.use(asAdmin, getApiRouter(services));

	mockGetEnabledIntegrations.mockReturnValue(["RestApiIntegration"]);

	// eslint-disable-next-line
	const missing = await (request(app) as TestAgent).get(
		"/system/integration"
	);
	// eslint-disable-next-line
	const unknown = await (request(app) as TestAgent).get(
		"/system/integration?name=Nope"
	);

	expect(missing.status).toBe(400);
	expect(unknown.status).toBe(404);
});

test("Returns device types for all or one integration", async () => {
	const app = express();

	app.use(asAdmin, getApiRouter(services));

	// eslint-disable-next-line
	const all = await (request(app) as TestAgent).get("/system/device-types");
	// eslint-disable-next-line
	const shelly = await (request(app) as TestAgent).get(
		"/system/device-types?integration=ShellyIntegration"
	);
	// eslint-disable-next-line
	const unknown = await (request(app) as TestAgent).get(
		"/system/device-types?integration=Nope"
	);

	expect(all.status).toBe(200);
	expect(
		(all.body as { integration: string }[]).map(
			({ integration }) => integration
		)
	).toEqual(Object.values(IntegrationType));
	expect(shelly.status).toBe(200);
	expect(shelly.body).toStrictEqual([
		{
			integration: "ShellyIntegration",
			deviceTypes: JSON.parse(
				JSON.stringify(
					IntegrationService.getDeviceTypes(
						IntegrationType.ShellyIntegration
					)
				)
			) as unknown
		}
	]);
	expect(unknown.status).toBe(404);
});

test("Writes new value", async () => {
	const values = [
		new Value("device-1", "meas-1", 10, Date.now()),
		new Value("device-1", "meas-2", 11, Date.now())
	];
	const app = express();

	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/values")
		.send(values);

	expect(response.status).toBe(200);
	expect(mockWrite).toHaveBeenCalled();
	expect(mockWrite).toHaveBeenCalledWith(values);
});

test("Writes values without time using the current time", async () => {
	const now = 1_700_000_000_000;
	vi.spyOn(Date, "now").mockReturnValue(now);
	const app = express();

	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).post("/values").send([
		{ deviceId: "device-1", measurementId: "meas-1", value: 10 },
		{
			deviceId: "device-1",
			measurementId: "meas-2",
			value: 11,
			time: 1000
		}
	]);

	vi.restoreAllMocks();
	expect(response.status).toBe(200);
	expect(mockWrite).toHaveBeenLastCalledWith([
		new Value("device-1", "meas-1", 10, now),
		new Value("device-1", "meas-2", 11, 1000)
	]);
});

test("Returns a device value range", async () => {
	const values = [new Value("device-1", "meas-1", 10, Date.now())];
	const app = express();

	app.use(asAdmin, getApiRouter(services));
	mockReadDeviceValues.mockResolvedValueOnce(values);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).get(
		"/values/device-1?startTime=100&endTime=200"
	);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual(
		values.map(({ deviceId, measurementId, value, time }) => ({
			deviceId,
			measurementId,
			value,
			time
		}))
	);
	expect(mockReadDeviceValues).toHaveBeenCalledWith("device-1", 100, 200);
});

test("Returns an error when reading a device value range fails", async () => {
	const app = express();
	app.use(asAdmin, getApiRouter(services));
	mockReadDeviceValues.mockRejectedValueOnce(
		new Error("Database unavailable")
	);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).get(
		"/values/device-1?startTime=100&endTime=200"
	);

	expect(response.status).toBe(500);
	expect(response.text).toBe("Failed to read values.");
});

test("Returns an error when writing values fails", async () => {
	const app = express();
	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));
	mockWrite.mockRejectedValueOnce(new Error("Integration unavailable"));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).post("/values").send([]);

	expect(response.status).toBe(500);
	expect(response.text).toBe("Failed to write values.");
});

test("Controls value", async () => {
	const value = new Value("device-1", "meas-1", 10, Date.now());
	const app = express();

	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent).put("/values").send({
		deviceId: value.deviceId,
		measurementId: value.measurementId,
		value: value.value
	});

	expect(response.status).toBe(200);
	expect(mockControl).toHaveBeenCalledWith(
		expect.objectContaining({
			deviceId: value.deviceId,
			measurementId: value.measurementId,
			value: value.value,
			time: expect.any(Number) as number
		})
	);
});

test("Returns an error when controlling a value fails", async () => {
	const app = express();
	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));
	mockControl.mockRejectedValueOnce(new Error("Device unavailable"));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.put("/values")
		.send(new Value("device-1", "meas-1", 10, Date.now()));

	expect(response.status).toBe(500);
	expect(response.text).toBe("Failed to control value.");
});

test("Saves devices and assets", async () => {
	const app = express();

	app.use(express.json());
	app.use(asAdmin, getApiRouter(services));

	const devices = [{ id: "lamp" }];
	const assets = [{ id: "room" }];
	const version = "version-1";

	/* eslint-disable */
	const missing = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices });
	mockSaveConfig.mockImplementationOnce(() => {
		throw new ConfigError("deviceNotFound", 'Device "lamp" not found.', {
			device: "lamp"
		});
	});
	const invalid = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices, assets, version });
	mockSaveConfig.mockImplementationOnce(() => {
		throw new Error("Disk full");
	});
	const failed = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices, assets, version });
	const saved = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices, assets, version });
	mockSaveConfig.mockImplementationOnce(() => {
		throw new ConfigChangedError();
	});
	const changed = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices, assets, version: "version-0" });
	services.restartRequested = true;
	const restarting = await (request(app) as TestAgent)
		.put("/system/assets-config")
		.send({ devices, assets, version });
	services.restartRequested = false;
	/* eslint-enable */

	expect(missing.status).toBe(400);
	expect(invalid.status).toBe(400);
	expect(invalid.body).toStrictEqual({
		message: 'Device "lamp" not found.',
		code: "deviceNotFound",
		values: { device: "lamp" }
	});
	expect(failed.status).toBe(400);
	expect(failed.body).toStrictEqual({ message: "Disk full" });
	expect(saved.status).toBe(204);
	expect(changed.status).toBe(409);
	expect(restarting.status).toBe(409);
	expect(mockSaveConfig.mock.calls).toEqual([
		[devices, assets, version],
		[devices, assets, version],
		[devices, assets, version],
		[devices, assets, "version-0"]
	]);
});
