import { vi, expect, test } from "vitest";
import request from "supertest";
import express from "express";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getLoginRouter from "../../src/service/http/routes/login/index.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import TooManyLoginsError from "../../src/service/user/TooManyLoginsError.js";
import type UserService from "../../src/service/user/UserService.js";
import type TestAgent from "supertest/lib/agent.js";

const mockAuthenticate = vi.hoisted(() => vi.fn());

const services = new ServiceLocator(
	new Map([
		[
			"UserService",
			{
				authenticate: mockAuthenticate
			} as unknown as UserService
		]
	] as [string, ServiceBase][])
);

test("Authenticates user and responds with token", async () => {
	const app = express();
	const username = "test";
	const password = "password";
	const token = "test-token";

	app.use(express.json());
	app.use(getLoginRouter(services));

	mockAuthenticate.mockReturnValueOnce(token);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/")
		.send({ username, password })
		.set("Accept", "application/json");

	expect(mockAuthenticate).toHaveBeenCalledWith(
		username,
		password,
		expect.any(String)
	);
	expect(response.status).toBe(200);
	expect(response.text).toBe(token);
});

test("Responds with 401 when authentication fails", async () => {
	const app = express();

	app.use(express.json());
	app.use(getLoginRouter(services));

	mockAuthenticate.mockImplementationOnce(() => {
		throw new Error("Authentication failed.");
	});

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/")
		.send({ username: "test", password: "wrong" });

	expect(response.status).toBe(401);
});

test("Responds with 429 after too many failed logins", async () => {
	const app = express();

	app.use(express.json());
	app.use(getLoginRouter(services));

	mockAuthenticate.mockImplementationOnce(() => {
		throw new TooManyLoginsError("test");
	});

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/")
		.send({ username: "test", password: "right" });

	expect(response.status).toBe(429);
});

test("Passes the client address from behind a proxy", async () => {
	const app = express();

	app.set("trust proxy", "loopback");
	app.use(express.json());
	app.use(getLoginRouter(services));
	mockAuthenticate.mockReturnValueOnce("token");

	// eslint-disable-next-line
	await (request(app) as TestAgent)
		.post("/")
		.set("X-Forwarded-For", "203.0.113.1")
		.send({ username: "test", password: "right" });

	expect(mockAuthenticate).toHaveBeenCalledWith(
		"test",
		"right",
		"203.0.113.1"
	);
});
