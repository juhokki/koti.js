import { vi, expect, test } from "vitest";
import request from "supertest";
import express from "express";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getRouter from "../../src/service/http/routes/index.js";
import ServiceBase from "../../src/service/ServiceBase.js";
import type IntegrationService from "../../src/service/integration/IntegrationService.js";
import type UserService from "../../src/service/user/UserService.js";
import type HttpServiceSettings from "../../src/service/http/HttpServiceSettings.js";
import type TestAgent from "supertest/lib/agent.js";
import type { User as UserPayload } from "../../../shared/model.ts";
import type DataService from "../../src/service/data/DataService.js";

const mockVerifyBasic = vi.hoisted(() => vi.fn());
const mockVerifyJwt = vi.hoisted(() => vi.fn());
const mockWrite = vi.hoisted(() => vi.fn());

const services = new ServiceLocator(
	new Map([
		["DataService", {} as unknown as DataService],
		["SystemService", {} as unknown as DataService],
		["RecipeService", {} as unknown as DataService],
		["MetricService", { getSamples: () => [] } as unknown as DataService],
		[
			"UserService",
			{
				verifyBasic: mockVerifyBasic,
				verifyJWT: mockVerifyJwt
			} as unknown as UserService
		],
		[
			"IntegrationService",
			{
				get: () => ({
					write: mockWrite
				})
			} as unknown as IntegrationService
		]
	] as [string, ServiceBase][])
);

const settings = {
	frontend: "/test",
	port: 0
} satisfies HttpServiceSettings;

test("Responds with 401 when no authentication", async () => {
	const app = express();

	app.use(getRouter(services, settings));

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/api/values")
		.send([]);

	expect(response.status).toBe(401);
});

test("Responds with 200 when using basic authentication", async () => {
	const username = "test";
	const password = "password";
	const locale = "fi";
	const app = express();

	app.use(getRouter(services, settings));

	mockWrite.mockReturnValue(Promise.resolve());
	mockVerifyBasic.mockReturnValue({
		username,
		locale,
		role: "api"
	} satisfies UserPayload);

	const auth = `Basic ${Buffer.from(username + ":" + password).toString("base64")}`;

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/api/values")
		.set("Authorization", auth)
		.send([]);

	expect(mockVerifyBasic).toHaveBeenCalledWith(
		username,
		password,
		expect.any(String)
	);
	expect(response.status).toBe(200);
});

test("Responds with 200 when using bearer authentication", async () => {
	const username = "test";
	const token = "test-token";
	const locale = "fi";
	const app = express();

	app.use(getRouter(services, settings));

	mockWrite.mockReturnValue(Promise.resolve());
	mockVerifyJwt.mockReturnValue({
		username,
		locale,
		role: "api"
	} satisfies UserPayload);

	const auth = `Bearer ${token}`;

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/api/values")
		.set("Authorization", auth)
		.send([]);

	expect(response.status).toBe(200);
});

test.each([
	{ role: "api", method: "get", path: "/api/values/device-1", status: 403 },
	{ role: "api", method: "put", path: "/api/values", status: 403 },
	{ role: "api", method: "get", path: "/api/recipes", status: 403 },
	{ role: "api", method: "get", path: "/api/system", status: 403 },
	{ role: "api", method: "put", path: "/api/user/locale", status: 403 },
	{ role: "user", method: "get", path: "/api/system", status: 403 },
	{ role: "user", method: "get", path: "/API/System/logs", status: 403 },
	{
		role: "user",
		method: "put",
		path: "/api/system/assets-config",
		status: 403
	},
	{ role: "user", method: "get", path: "/api/system/metrics", status: 403 },
	{ role: "api", method: "get", path: "/api/system/metrics", status: 403 },
	{ role: "admin", method: "get", path: "/api/system/metrics", status: 200 },
	{ role: "api", method: "get", path: "/api/analytics", status: 403 },
	{ role: "api", method: "post", path: "/api/analytics/chat", status: 403 },
	{ role: "user", method: "get", path: "/api/system/users", status: 403 },
	{ role: "user", method: "post", path: "/api/system/users", status: 403 },
	{
		role: "user",
		method: "delete",
		path: "/api/system/users/test",
		status: 403
	},
	{ role: "api", method: "get", path: "/api/system/users", status: 403 },
	{ role: "api", method: "put", path: "/api/user/password", status: 403 },
	{ role: "user", method: "post", path: "/api/values", status: 200 },
	{
		role: "admin",
		method: "get",
		path: "/api/system/device-types",
		status: 200
	}
] as const)(
	"Responds with $status to $role: $method $path",
	async ({ role, method, path, status }) => {
		const app = express();
		app.use(getRouter(services, settings));
		mockWrite.mockResolvedValue(undefined);
		mockVerifyJwt.mockReturnValue({ username: "test", locale: "fi", role });

		// eslint-disable-next-line
		const response = await (request(app) as TestAgent)
			[method](path)
			.set("Authorization", "Bearer token")
			.send([]);

		expect(response.status).toBe(status);
	}
);
