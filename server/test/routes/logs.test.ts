import { vi, expect, test, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import getLogsRouter from "../../src/service/http/routes/api/logs.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import type TestAgent from "supertest/lib/agent.js";

const mockGetLogs = vi.fn();

const services = new ServiceLocator(
	new Map([
		["LogService", { getLogs: mockGetLogs } as unknown as ServiceBase]
	])
);

const page = { entries: [] };

beforeEach(() => {
	mockGetLogs.mockReset();
	mockGetLogs.mockReturnValue(page);
});

function createApp() {
	const app = express();
	app.use(getLogsRouter(services));
	return app;
}

test("Passes start, end and default level", async () => {
	// eslint-disable-next-line
	const response = await (request(createApp()) as TestAgent).get(
		"/system/logs?start=5&end=10"
	);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual(page);
	expect(mockGetLogs).toHaveBeenCalledWith({
		start: 5,
		end: 10,
		levels: [10]
	});
});

test("Passes multiple levels", async () => {
	// eslint-disable-next-line
	const response = await (request(createApp()) as TestAgent).get(
		"/system/logs?start=5&end=10&level=info&level=warn&level=error"
	);

	expect(response.status).toBe(200);
	expect(mockGetLogs).toHaveBeenCalledWith({
		start: 5,
		end: 10,
		levels: [30, 40, 50]
	});
});

test.each([
	"",
	"start=5",
	"end=5",
	"start=-1&end=5",
	"start=abc&end=5",
	"start=10&end=5",
	"start=1&end=5&level=loud",
	"start=1&end=5&level=info&level=loud"
])("Responds with 400 for invalid query %s", async (query) => {
	// eslint-disable-next-line
	const response = await (request(createApp()) as TestAgent).get(
		`/system/logs?${query}`
	);

	expect(response.status).toBe(400);
	expect(mockGetLogs).not.toHaveBeenCalled();
});

test("Responds with 500 when reading fails", async () => {
	mockGetLogs.mockImplementation(() => {
		throw new Error("fail");
	});

	// eslint-disable-next-line
	const response = await (request(createApp()) as TestAgent).get(
		"/system/logs?start=1&end=2"
	);

	expect(response.status).toBe(500);
});
