import express from "express";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { beforeEach, expect, test, vi } from "vitest";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getRouter from "../../src/service/http/routes/index.js";
import UserError from "../../src/service/user/UserError.js";

const mockUserService = {
	isSetupRequired: vi.fn(),
	createFirstAdmin: vi.fn()
};
const empty = {} as unknown as ServiceBase;
const app = express();
// The whole router, as setup must work without logging in.
app.use(
	getRouter(
		new ServiceLocator(
			new Map([
				["DataService", empty],
				["SystemService", empty],
				["RecipeService", empty],
				["IntegrationService", empty],
				["UserService", mockUserService as unknown as ServiceBase]
			])
		),
		{ frontend: "/test", port: 0 }
	)
);

const admin = { username: "alice", password: "long enough", locale: "fi" };
const post = async (body: object) =>
	// eslint-disable-next-line
	await (request(app) as TestAgent).post("/user/setup").send(body);

beforeEach(() => {
	vi.resetAllMocks();
});

test.each([true, false])(
	"Tells whether setup is required: %s",
	async (required) => {
		mockUserService.isSetupRequired.mockReturnValueOnce(required);

		// eslint-disable-next-line
		const response = await (request(app) as TestAgent).get("/user/setup");

		expect(response.status).toBe(200);
		expect(response.body).toEqual({ required });
	}
);

test("Creates the first admin from the known fields", async () => {
	mockUserService.createFirstAdmin.mockReturnValueOnce("token");

	const response = await post({ ...admin, role: "user" });

	expect(response.status).toBe(200);
	expect(response.text).toBe("token");
	expect(mockUserService.createFirstAdmin).toHaveBeenCalledWith(admin);
});

test.each([{ username: 1 }, { password: null }, { locale: "sv" }])(
	"Rejects an invalid first admin: %j",
	async (changes) => {
		expect((await post({ ...admin, ...changes })).status).toBe(400);
		expect(mockUserService.createFirstAdmin).not.toHaveBeenCalled();
	}
);

test("Reports why the first admin was not created", async () => {
	mockUserService.createFirstAdmin.mockImplementationOnce(() => {
		throw new UserError("setupDone", "Already created");
	});
	const rejected = await post(admin);
	expect(rejected.status).toBe(400);
	expect(rejected.body).toEqual({
		message: "Already created",
		code: "setupDone"
	});

	mockUserService.createFirstAdmin.mockImplementationOnce(() => {
		throw new Error("Disk full");
	});
	expect((await post(admin)).status).toBe(500);
});
