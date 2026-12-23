import { vi, expect, test } from "vitest";
import request from "supertest";
import express from "express";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getLoginRouter, {
	FAILED_LOGIN_WINDOW_MS,
	MAX_FAILED_LOGINS
} from "../../src/service/http/routes/login/index.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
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

	expect(mockAuthenticate).toHaveBeenCalledWith(username, password);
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

test("Blocks login after too many failed attempts", async () => {
	const app = express();

	app.use(express.json());
	app.use(getLoginRouter(services));

	mockAuthenticate.mockImplementation(() => {
		throw new Error("Authentication failed.");
	});

	for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
		// eslint-disable-next-line
		const response = await (request(app) as TestAgent)
			.post("/")
			.send({ username: "blocked", password: "wrong" });
		expect(response.status).toBe(401);
	}

	mockAuthenticate.mockReset();
	mockAuthenticate.mockReturnValue("token");

	// eslint-disable-next-line
	const blocked = await (request(app) as TestAgent)
		.post("/")
		.send({ username: "blocked", password: "right" });

	expect(blocked.status).toBe(429);
	expect(mockAuthenticate).not.toHaveBeenCalled();

	// Other users are not affected.
	// eslint-disable-next-line
	const other = await (request(app) as TestAgent)
		.post("/")
		.send({ username: "other", password: "right" });

	expect(other.status).toBe(200);
	mockAuthenticate.mockReset();
});

async function failLogins(app: express.Express, forwardedFor: string) {
	mockAuthenticate.mockImplementation(() => {
		throw new Error("Authentication failed.");
	});

	for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
		// eslint-disable-next-line
		await (request(app) as TestAgent)
			.post("/")
			.set("X-Forwarded-For", forwardedFor)
			.send({ username: "proxied", password: "wrong" });
	}

	mockAuthenticate.mockReset();
	mockAuthenticate.mockReturnValue("token");
}

test("Counts failed logins per client address behind a proxy", async () => {
	const app = express();

	app.set("trust proxy", "loopback");
	app.use(express.json());
	app.use(getLoginRouter(services));

	await failLogins(app, "203.0.113.1");

	// eslint-disable-next-line
	const blocked = await (request(app) as TestAgent)
		.post("/")
		.set("X-Forwarded-For", "203.0.113.1")
		.send({ username: "proxied", password: "right" });
	// eslint-disable-next-line
	const other = await (request(app) as TestAgent)
		.post("/")
		.set("X-Forwarded-For", "203.0.113.2")
		.send({ username: "proxied", password: "right" });

	expect(blocked.status).toBe(429);
	expect(other.status).toBe(200);
	mockAuthenticate.mockReset();
});

test("Allows login again after the failed login window", async () => {
	const app = express();
	const now = Date.now();
	const dateNow = vi.spyOn(Date, "now").mockReturnValue(now);

	app.use(express.json());
	app.use(getLoginRouter(services));

	await failLogins(app, "");

	dateNow.mockReturnValue(now + FAILED_LOGIN_WINDOW_MS + 1);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/")
		.send({ username: "proxied", password: "right" });

	expect(response.status).toBe(200);
	dateNow.mockRestore();
	mockAuthenticate.mockReset();
});
