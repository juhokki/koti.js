import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ChatEvent, ChatMessage } from "../../../shared/api.ts";
import AnalyticsService, {
	FIRST_CHECK_DELAY_MS
} from "../../src/service/analytics/AnalyticsService.js";
import type AnalyticsServiceSettings from "../../src/service/analytics/AnalyticsServiceSettings.js";
import logger from "../../src/util/log/logger.js";
import {
	createEndlessModel,
	createServices,
	createStreamModel,
	createTextModel,
	createTextParts,
	createToolParts,
	user
} from "./analyticsFixtures.js";

const mockCreate = vi.hoisted(() => vi.fn());

vi.mock("../../src/service/analytics/ModelFactory.js", () => ({
	default: class {
		settings: AnalyticsServiceSettings;
		create = mockCreate;

		constructor(settings: AnalyticsServiceSettings) {
			this.settings = settings;
		}

		isConfigured() {
			return Boolean(this.settings.apiKey);
		}
	}
}));

const HOUR_MS = 3_600_000;
const noFindings = JSON.stringify({ findings: [] });
const question: ChatMessage[] = [{ role: "user", text: "Onko sauna lämmin?" }];
let dir: string;
let settings: AnalyticsServiceSettings;

beforeEach(() => {
	dir = mkdtempSync(path.join(tmpdir(), "koti-analytics-"));
	settings = {
		file: path.join(dir, "analytics.json"),
		provider: "anthropic",
		model: "test-model",
		apiKey: "test-key"
	};
	vi.spyOn(logger, "error").mockImplementation(() => undefined);
});

afterEach(() => {
	rmSync(dir, { recursive: true });
	vi.useRealTimers();
	vi.restoreAllMocks();
});

function createService(
	model?: object,
	changes: Partial<AnalyticsServiceSettings> = {},
	services = createServices().services
) {
	mockCreate.mockReturnValue({ model });
	return new AnalyticsService(services, { ...settings, ...changes });
}

async function runCheck(service: AnalyticsService) {
	expect(service.startCheck()).toBe(true);
	await vi.waitFor(() => {
		expect(service.getState().checking).toBe(false);
	});
}

async function ask(
	service: AnalyticsService,
	messages = question,
	signal = new AbortController().signal
) {
	const events: ChatEvent[] = [];
	await service.chat(user, messages, signal, (event) => {
		events.push(event);
	});
	return events;
}

test.each([undefined, { apiKey: "" }])(
	"Does nothing without settings or an API key",
	async (changes) => {
		const { services } = createServices();
		const service = new AnalyticsService(
			services,
			changes && { ...settings, ...changes }
		);
		service.afterStart();

		expect(service.getState()).toEqual({
			configured: false,
			checking: false,
			lastCheck: null,
			findings: []
		});
		expect(service.startCheck()).toBe(false);
		expect(service.getParameters()).toEqual([
			{ name: "Status", value: "Not set up" }
		]);
		await expect(ask(service)).rejects.toThrow("not been set up");
		await service.stop();
	}
);

test("Saves the findings of a check and drops unknown IDs", async () => {
	const texts = { fi: "Lämmin", en: "Warm" };
	const finding = {
		severity: "warning",
		deviceId: "sauna",
		measurementId: "temperature",
		title: texts,
		description: texts
	};
	const model = createTextModel(
		JSON.stringify({
			findings: [
				finding,
				{ ...finding, measurementId: "made-up" },
				{ ...finding, deviceId: "made-up" }
			]
		})
	);
	const service = createService(model);
	await runCheck(service);

	const { findings, lastCheck } = service.getState();
	expect(lastCheck?.failed).toBe(false);
	expect(findings).toHaveLength(3);
	expect(findings[0]).toMatchObject({ ...finding, time: lastCheck?.time });
	expect(
		findings.map(({ deviceId, measurementId }) => [deviceId, measurementId])
	).toEqual([
		["sauna", "temperature"],
		["sauna", null],
		[null, null]
	]);
	expect(service.getParameters()).toContainEqual({
		name: "Input tokens since start",
		value: 100
	});

	// The findings remain after a restart and are told to the next check.
	const nextModel = createTextModel(noFindings);
	const next = createService(nextModel);
	expect(next.getState().findings).toEqual(findings);
	await runCheck(next);
	expect(JSON.stringify(nextModel.doGenerateCalls[0]?.prompt)).toContain(
		"Warm"
	);
});

test("A check compares the time to the days before it", async () => {
	vi.useFakeTimers({
		now: new Date("2027-01-10T12:00:00Z"),
		toFake: ["Date"]
	});
	const readSummary = vi
		.fn()
		.mockResolvedValue([
			{ time: 0, average: 71.123456789, min: 70, max: 75, count: 9 }
		]);
	const { services, logBuffer } = createServices({ readSummary });
	const now = Date.now();
	logBuffer.add({ level: 50, time: now - 1000, msg: "x" });
	const model = createTextModel(noFindings);
	await runCheck(createService(model, {}, services));

	const start = now - 6 * HOUR_MS;
	const week = 7 * 24 * HOUR_MS;
	expect(readSummary.mock.calls.slice(0, 2)).toEqual([
		["sauna", "temperature", start, now, now - start],
		["sauna", "temperature", start - week, start, week]
	]);
	const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
	expect(prompt).toContain("71.1235");
	expect(prompt).toContain('{\\"logBeginsAt\\":');
	expect(prompt).toContain('\\"warnings\\":0,\\"errors\\":1}');
});

test.each(["not json", JSON.stringify({ findings: [{ severity: "bad" }] })])(
	"A check with an invalid answer fails and keeps the findings: %s",
	async (answer) => {
		writeFileSync(
			settings.file,
			JSON.stringify({ checkedUntil: 5, findings: [{ id: "old" }] })
		);
		const service = createService(createTextModel(answer));
		await runCheck(service);

		expect(service.getState()).toMatchObject({
			lastCheck: { failed: true },
			findings: [{ id: "old" }]
		});
	}
);

test("Errors are logged without the request", async () => {
	const service = createService(
		createTextModel(() =>
			Promise.reject(
				Object.assign(new Error("overloaded"), { body: "home data" })
			)
		)
	);
	await runCheck(service);

	expect(logger.error).toHaveBeenCalledWith(
		{ reason: "Error: overloaded" },
		"Failed to check the home with AI."
	);
});

test("Checks run at the interval, counted from the saved time", async () => {
	vi.useFakeTimers();
	const model = createTextModel(noFindings);
	const service = createService(model);
	service.afterStart();

	await vi.advanceTimersByTimeAsync(FIRST_CHECK_DELAY_MS);
	expect(model.doGenerateCalls).toHaveLength(1);
	await vi.advanceTimersByTimeAsync(4 * HOUR_MS);
	await service.stop();

	const restarted = createService(model);
	restarted.afterStart();
	await vi.advanceTimersByTimeAsync(2 * HOUR_MS - 2000);
	expect(model.doGenerateCalls).toHaveLength(1);
	await vi.advanceTimersByTimeAsync(4000);
	expect(model.doGenerateCalls).toHaveLength(2);

	await restarted.stop();
	await vi.advanceTimersByTimeAsync(10 * HOUR_MS);
	expect(model.doGenerateCalls).toHaveLength(2);
	expect(restarted.startCheck()).toBe(false);
});

test("Checks do not overlap, and stopping cancels a check", async () => {
	const model = createTextModel(
		(signal) =>
			new Promise((_, reject) => {
				signal?.addEventListener("abort", () => {
					reject(new Error("aborted"));
				});
			})
	);
	const service = createService(model);
	expect(service.startCheck()).toBe(true);
	expect(service.startCheck()).toBe(false);
	expect(service.getState().checking).toBe(true);
	await vi.waitFor(() => {
		expect(model.doGenerateCalls).toHaveLength(1);
	});

	await service.stop();
	expect(service.getState()).toMatchObject({
		checking: false,
		lastCheck: null
	});
	expect(logger.error).not.toHaveBeenCalled();
});

test("Answers with the help of a tool", async () => {
	const model = createStreamModel(
		createToolParts("getDevices", {}),
		createTextParts(["Sauna on ", "72,5 °C."])
	);
	const service = createService(model);

	expect(await ask(service)).toEqual([
		{ type: "tool", name: "getDevices" },
		{ type: "text", text: "Sauna on " },
		{ type: "text", text: "72,5 °C." },
		{ type: "end" }
	]);
	expect(JSON.stringify(model.doStreamCalls[0]?.prompt)).toContain(
		"unclear, answer in Finnish"
	);
	expect(JSON.stringify(model.doStreamCalls[1]?.prompt)).toContain("72.5");
});

test("Text around the use of a tool is in its own paragraphs", async () => {
	const service = createService(
		createStreamModel(
			[
				...createTextParts(["Katson."]).slice(0, -1),
				...createToolParts("getAlarms", {}).slice(1)
			],
			createTextParts(["Valmis."])
		)
	);
	const text = (await ask(service))
		.map((event) => (event.type === "text" ? event.text : ""))
		.join("");

	expect(text).toBe("Katson.\n\nValmis.");
});

test("Only the latest messages are sent, starting from the user", async () => {
	const model = createStreamModel(createTextParts(["Ok"]));
	const messages = Array.from({ length: 31 }, (_, index) => ({
		role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
		text: `message ${String(index)}`
	}));
	await ask(createService(model), messages);

	const sent = model.doStreamCalls[0]?.prompt.filter(
		({ role }) => role !== "system"
	);
	expect(sent).toHaveLength(19);
	expect(sent?.[0]).toMatchObject({
		role: "user",
		content: [{ text: "message 12" }]
	});
});

test.each([
	["content-filter", "declined"],
	["length", "incomplete"]
] as const)("An answer that ends with %s is %s", async (reason, code) => {
	const service = createService(
		createStreamModel(createTextParts(["Osa"], reason))
	);

	expect((await ask(service)).at(-1)).toEqual({ type: "error", code });
});

test("An error in the middle of an answer is told to the user", async () => {
	const service = createService(
		createStreamModel([
			...createTextParts(["Osa"]).slice(0, 3),
			{ type: "error", error: new Error("lost") }
		])
	);

	expect(await ask(service)).toEqual([
		{ type: "text", text: "Osa" },
		{ type: "error", code: "failed" }
	]);
});

test("A cancelled answer ends quietly and lets the user ask again", async () => {
	const controller = new AbortController();
	const service = createService(
		createStreamModel(createTextParts(["a", "b"]), createTextParts(["c"]))
	);
	await service.chat(user, question, controller.signal, () => {
		controller.abort();
	});
	expect(logger.error).not.toHaveBeenCalled();

	expect((await ask(service)).at(-1)).toEqual({ type: "end" });
});

test("A user can ask one question at a time and a limited number in a day", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	const service = createService(
		createStreamModel(
			createTextParts(["1"]),
			createTextParts(["2"]),
			createTextParts(["3"]),
			createTextParts(["4"])
		),
		{ maxDailyQuestions: 2 }
	);
	const first = ask(service);
	await expect(ask(service)).rejects.toMatchObject({ code: "busy" });
	await first;
	await ask(service);
	await expect(ask(service)).rejects.toMatchObject({ code: "dailyLimit" });

	// The limits are separate for each user.
	await service.chat(
		{ ...user, username: "other" },
		question,
		new AbortController().signal,
		() => undefined
	);
	vi.setSystemTime(Date.now() + 24 * HOUR_MS);
	await expect(ask(service)).resolves.toBeTruthy();
});

test("Scheduled checks can be turned off", async () => {
	vi.useFakeTimers();
	const readSummary = vi.fn().mockResolvedValue([]);
	const { services } = createServices({ readSummary });
	const model = createTextModel(noFindings);
	const service = createService(model, { checkIntervalHours: 0 }, services);
	service.afterStart();
	await vi.advanceTimersByTimeAsync(24 * HOUR_MS);
	expect(model.doGenerateCalls).toHaveLength(0);

	expect(service.startCheck()).toBe(true);
	await vi.advanceTimersByTimeAsync(24 * HOUR_MS);
	expect(model.doGenerateCalls).toHaveLength(1);
	expect(readSummary.mock.calls[0]?.[4]).toBe(6 * HOUR_MS);
});

test("A check waits also for an interval longer than a timer can be", async () => {
	vi.useFakeTimers();
	const model = createTextModel(noFindings);
	const service = createService(model, { checkIntervalHours: 720 });
	service.afterStart();
	await vi.advanceTimersByTimeAsync(FIRST_CHECK_DELAY_MS + 719 * HOUR_MS);
	expect(model.doGenerateCalls).toHaveLength(1);
	await vi.advanceTimersByTimeAsync(2 * HOUR_MS);
	expect(model.doGenerateCalls).toHaveLength(2);
	await service.stop();
});

test("Wrong settings leave the analytics off", () => {
	mockCreate.mockImplementation(() => {
		throw new Error("Unknown AI provider");
	});
	const service = new AnalyticsService(createServices().services, settings);

	expect(service.getState().configured).toBe(false);
	expect(logger.error).toHaveBeenCalled();
});

test("The last step has no tools, so that the work is not lost", async () => {
	const checkModel = createEndlessModel(noFindings);
	const service = createService(checkModel);
	await runCheck(service);
	expect(service.getState().lastCheck?.failed).toBe(false);
	expect(checkModel.doGenerateCalls).toHaveLength(15);

	const chatModel = createEndlessModel("Valmis");
	const events = await ask(createService(chatModel));
	expect(events.slice(-2)).toEqual([
		{ type: "text", text: "Valmis" },
		{ type: "end" }
	]);
	expect(chatModel.doStreamCalls).toHaveLength(15);
});
