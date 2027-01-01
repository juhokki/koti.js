import { generateText } from "ai";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, expect, test, vi } from "vitest";
import AnalyticsService from "../../src/service/analytics/AnalyticsService.js";
import type AnalyticsServiceSettings from "../../src/service/analytics/AnalyticsServiceSettings.js";
import ModelFactory from "../../src/service/analytics/ModelFactory.js";
import { createServices } from "./analyticsFixtures.js";

const mockFetch = vi.fn();

afterEach(() => {
	vi.unstubAllGlobals();
});

// Returns the request that is sent for the model.
async function getRequest(factory: ModelFactory, modelId: string) {
	vi.stubGlobal("fetch", mockFetch.mockRejectedValue(new Error("offline")));
	await generateText({
		...factory.create(modelId),
		prompt: "Hello",
		maxRetries: 0
	}).catch(() => undefined);

	const [url, { headers, body }] = mockFetch.mock.calls[0] as [
		string,
		{ headers: Record<string, string>; body: string }
	];
	return {
		url,
		headers: new Headers(headers),
		body: JSON.parse(body) as Record<string, unknown>
	};
}

test.each([
	["claude-opus-5-6", "default"],
	["claude-haiku-5-5", undefined]
])("Calls %s with fallbacks %s", async (modelId, fallbacks) => {
	const factory = new ModelFactory({ provider: "anthropic", apiKey: "key" });
	expect(factory.isConfigured()).toBe(true);
	const { url, headers, body } = await getRequest(factory, modelId);

	expect(url).toBe("https://api.anthropic.com/v1/messages");
	expect(headers.get("x-api-key")).toBe("key");
	expect(body).toMatchObject({
		model: modelId,
		output_config: { effort: "medium" },
		cache_control: { type: "ephemeral" }
	});
	expect(body.fallbacks).toBe(fallbacks);
});

test("Gemini can use the tools and the findings of a check", async () => {
	const texts = { fi: "Lämmin", en: "Warm" };
	const finding = {
		severity: "info",
		deviceId: "sauna",
		measurementId: null,
		title: texts,
		description: texts
	};
	const respond = (part: object) =>
		Response.json({
			candidates: [
				{
					content: { role: "model", parts: [part] },
					finishReason: "STOP"
				}
			],
			usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 }
		});
	vi.stubGlobal(
		"fetch",
		mockFetch
			.mockResolvedValueOnce(
				respond({
					functionCall: { name: "getDevices", args: {} },
					thoughtSignature: "signature"
				})
			)
			.mockResolvedValueOnce(
				respond({ text: JSON.stringify({ findings: [finding] }) })
			)
	);
	const dir = mkdtempSync(path.join(tmpdir(), "koti-gemini-"));
	const service = new AnalyticsService(createServices().services, {
		file: path.join(dir, "analytics.json"),
		provider: "google",
		model: "gemini-helium",
		apiKey: "key"
	});
	service.startCheck();
	await vi.waitFor(() => {
		expect(service.getState().checking).toBe(false);
	});
	rmSync(dir, { recursive: true });

	expect(service.getState()).toMatchObject({
		lastCheck: { failed: false },
		findings: [finding]
	});
	const requests = mockFetch.mock.calls as [
		string,
		{ headers: Record<string, string>; body: string }
	][];
	expect(requests).toHaveLength(2);
	expect(requests[0]?.[0]).toBe(
		"https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent"
	);
	expect(new Headers(requests[0]?.[1].headers).get("x-goog-api-key")).toBe(
		"key"
	);
	expect(JSON.parse(requests[0]?.[1].body ?? "")).toMatchObject({
		generationConfig: {
			responseMimeType: "application/json",
			responseJsonSchema: { type: "object" },
			thinkingConfig: { thinkingLevel: "medium" }
		},
		tools: [
			{
				functionDeclarations: expect.arrayContaining([
					expect.objectContaining({ name: "getHistory" })
				]) as unknown
			}
		]
	});
	// Gemini needs the signature back with the result of the tool.
	expect(requests[1]?.[1].body).toContain("signature");
	expect(requests[1]?.[1].body).toContain("Lämpötila");
});

test("Calls an OpenAI compatible service, also without a key", async () => {
	const factory = new ModelFactory({
		provider: "openai-compatible",
		baseUrl: "http://localhost:11434/v1"
	});
	expect(factory.isConfigured()).toBe(true);
	const { url, headers, body } = await getRequest(factory, "local-model");

	expect(url).toBe("http://localhost:11434/v1/chat/completions");
	expect(headers.has("authorization")).toBe(false);
	expect(body.model).toBe("local-model");
});

test("Needs a key or an address, and a known provider", () => {
	expect(
		new ModelFactory({ provider: "anthropic", apiKey: "" }).isConfigured()
	).toBe(false);
	expect(
		new ModelFactory({ provider: "openai-compatible" }).isConfigured()
	).toBe(false);
	expect(() =>
		new ModelFactory({ provider: "other", apiKey: "key" }).create("model")
	).toThrow("Unknown AI provider other");
});

test("The settings of the analytics are required", () => {
	expect(
		() =>
			new AnalyticsService(
				createServices().services,
				undefined as unknown as AnalyticsServiceSettings
			)
	).toThrow(TypeError);
});
