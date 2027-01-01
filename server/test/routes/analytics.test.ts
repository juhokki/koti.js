import express, {
	type NextFunction,
	type Request,
	type Response
} from "express";
import { once } from "events";
import type { AddressInfo } from "net";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { expect, test, vi } from "vitest";
import type { ChatEvent, ChatMessage } from "../../../shared/api.ts";
import ChatLimitError from "../../src/service/analytics/ChatLimitError.js";
import getAnalyticsRouter from "../../src/service/http/routes/api/analytics.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";

type OnEvent = (event: ChatEvent) => void;

const mockChat = vi.fn();
const mockGetState = vi.fn();
const mockStartCheck = vi.fn();
const services = new ServiceLocator(
	new Map([
		[
			"AnalyticsService",
			{
				chat: mockChat,
				getState: mockGetState,
				startCheck: mockStartCheck
			} as unknown as ServiceBase
		]
	])
);
const messages: ChatMessage[] = [{ role: "user", text: "Hei" }];

function createApp(role = "user") {
	const app = express();
	app.use(express.json());
	app.use((req: Request, res: Response, next: NextFunction) => {
		Object.assign(req, { user: { username: "test", locale: "fi", role } });
		next();
	});
	app.use(getAnalyticsRouter(services));
	mockGetState.mockReturnValue({ configured: true, findings: [] });
	return app;
}

// eslint-disable-next-line
const agent = (role?: string) => request(createApp(role)) as TestAgent;

test("Returns the state to all users", async () => {
	const response = await agent().get("/analytics");

	expect(response.status).toBe(200);
	expect(response.body).toEqual({ configured: true, findings: [] });
});

test.each([
	["user", true, 403],
	["admin", true, 204],
	["admin", false, 409]
])(
	"Starting a check as %s (started: %s) is %i",
	async (role, started, status) => {
		mockStartCheck.mockReturnValue(started);
		const response = await agent(role).post("/analytics/check");

		expect(response.status).toBe(status);
		expect(mockStartCheck).toHaveBeenCalledTimes(role === "admin" ? 1 : 0);
	}
);

test("Streams the answer as lines of JSON", async () => {
	const events = [{ type: "text", text: "Hei\nhei" }, { type: "end" }];
	mockChat.mockImplementation((user, messages, signal, onEvent: OnEvent) => {
		(events as ChatEvent[]).forEach(onEvent);
		return Promise.resolve();
	});
	const response = await agent()
		.post("/analytics/chat")
		.buffer(true)
		.parse((res, callback) => {
			let data = "";
			res.on("data", (chunk) => (data += String(chunk)));
			res.on("end", () => {
				callback(null, data);
			});
		})
		.send({ messages });

	expect(response.status).toBe(200);
	expect(response.headers["cache-control"]).toContain("no-transform");
	expect(response.headers["x-accel-buffering"]).toBe("no");
	expect(
		(response.body as string)
			.trim()
			.split("\n")
			.map((line) => JSON.parse(line) as unknown)
	).toEqual(events);
	expect(mockChat).toHaveBeenCalledWith(
		expect.objectContaining({ username: "test" }),
		messages,
		expect.any(AbortSignal),
		expect.any(Function)
	);
});

test.each([
	undefined,
	{},
	{ messages: [] },
	{ messages: [{ role: "user", text: " " }] },
	{ messages: [{ role: "user", text: "a".repeat(2001) }] },
	{ messages: [{ role: "system", text: "Hei" }, ...messages] },
	{ messages: [...messages, { role: "assistant", text: "Hei" }] },
	{ messages: [null] }
])("Rejects an invalid question %#", async (body) => {
	const response = await agent().post("/analytics/chat").send(body);

	expect(response.status).toBe(400);
	expect(mockChat).not.toHaveBeenCalled();
});

test("Rejects questions over the limits, and when not set up", async () => {
	mockChat.mockRejectedValue(new ChatLimitError("dailyLimit"));
	const limited = await agent().post("/analytics/chat").send({ messages });
	expect(limited.status).toBe(429);
	expect(limited.body).toEqual({ code: "dailyLimit" });

	const app = createApp();
	mockGetState.mockReturnValue({ configured: false });
	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/analytics/chat")
		.send({ messages });
	expect(response.status).toBe(409);
});

test("Cancels the answer when the connection is closed", async () => {
	const cancelled = new Promise<void>((resolve) => {
		mockChat.mockImplementation(
			(user, messages, signal: AbortSignal, onEvent: OnEvent) => {
				onEvent({ type: "text", text: "Hei" });
				return new Promise<void>((finish) => {
					signal.addEventListener("abort", () => {
						resolve();
						finish();
					});
				});
			}
		);
	});
	const server = createApp().listen(0);
	await once(server, "listening");
	const controller = new AbortController();
	const { port } = server.address() as AddressInfo;
	const response = await fetch(
		`http://127.0.0.1:${String(port)}/analytics/chat`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ messages }),
			signal: controller.signal
		}
	);
	expect(response.status).toBe(200);
	controller.abort();
	await cancelled;
	server.close();
});
