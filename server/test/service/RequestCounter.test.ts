import express from "express";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { expect, test } from "vitest";
import RequestCounter from "../../src/service/http/RequestCounter.js";

test("Counts requests, failures and their duration since the previous call", async () => {
	const counter = new RequestCounter();
	const app = express();
	app.use(counter.middleware);
	app.get("/ok", (req, res) => {
		setTimeout(() => res.sendStatus(200), 20);
	});
	app.get("/error", (req, res) => {
		res.sendStatus(500);
	});

	for (const path of ["/ok", "/error", "/missing"]) {
		// eslint-disable-next-line
		await (request(app) as TestAgent).get(path);
	}

	const counts = counter.takeCounts();
	expect(counts).toMatchObject({ requests: 3, failedRequests: 2 });
	expect(counts.durationMs).toBeGreaterThan(15);
	expect(counter.takeCounts()).toEqual({
		requests: 0,
		failedRequests: 0,
		durationMs: 0
	});
});
