import { afterEach, expect, test, vi } from "vitest";
import type { ChatEvent, ChatMessage } from "../../../shared/api";
import AnalyticsApi from "../../src/api/AnalyticsApi";

const messages: ChatMessage[] = [{ role: "user", text: "Hei" }];

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function respond(chunks: Uint8Array[], init?: ResponseInit) {
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			chunks.forEach((chunk) => {
				controller.enqueue(chunk);
			});
			controller.close();
		}
	});
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, init)));
}

async function ask() {
	const events: ChatEvent[] = [];
	const result = AnalyticsApi.ask(
		messages,
		new AbortController().signal,
		(event) => {
			events.push(event);
		}
	);
	return { events, error: await result.catch((e: unknown) => e) };
}

test("Reads events that are split at any byte", async () => {
	const bytes = new TextEncoder().encode(
		'{"type":"text","text":"Lämmin"}\n{"type":"end"}\n'
	);
	respond(Array.from(bytes, (byte) => Uint8Array.of(byte)));

	expect(await ask()).toEqual({
		events: [{ type: "text", text: "Lämmin" }],
		error: undefined
	});
});

test("An answer without an end has failed", async () => {
	respond([new TextEncoder().encode('{"type":"text","text":"Osa"}\n')]);

	const { events, error } = await ask();
	expect(events).toHaveLength(1);
	expect(error).toMatchObject({ code: "failed" });
});

test.each([
	[200, '{"type":"error","code":"declined"}\n', "declined"],
	[429, '{"code":"dailyLimit"}', "dailyLimit"],
	[500, "", "failed"]
])("Status %i with %s is the error %s", async (status, body, code) => {
	respond([new TextEncoder().encode(body)], { status });

	expect((await ask()).error).toMatchObject({ code });
});
