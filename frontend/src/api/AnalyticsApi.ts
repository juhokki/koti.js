import type {
	AnalyticsState,
	ChatErrorResponse,
	ChatEvent,
	ChatMessage
} from "../../../shared/api";
import { ChatErrorCode } from "../../../shared/constants";
import AuthUtil from "../util/AuthUtil";

const STATUS_TOO_MANY_REQUESTS = 429;

export class ChatError extends Error {
	readonly code: ChatErrorCode;

	constructor(code: ChatErrorCode) {
		super(`Failed to get an answer: ${code}`);

		this.code = code;
	}
}

class AnalyticsApi {
	async getState(): Promise<AnalyticsState> {
		const response = await fetch("/api/analytics", {
			headers: { Authorization: AuthUtil.buildAuthorization() }
		});

		if (!response.ok) {
			throw new Error(
				`Failed to fetch analytics: ${String(response.status)}`
			);
		}

		return (await response.json()) as AnalyticsState;
	}

	async startCheck(): Promise<void> {
		const response = await fetch("/api/analytics/check", {
			method: "POST",
			headers: { Authorization: AuthUtil.buildAuthorization() }
		});

		if (!response.ok) {
			throw new Error(
				`Failed to start a check: ${String(response.status)}`
			);
		}
	}

	// Resolves when the whole answer has been received. Rejects with a
	// ChatError when it was not received.
	async ask(
		messages: ChatMessage[],
		signal: AbortSignal,
		onEvent: (event: ChatEvent) => void
	): Promise<void> {
		const response = await fetch("/api/analytics/chat", {
			method: "POST",
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				"Content-Type": "application/json"
			},
			body: JSON.stringify({ messages }),
			signal
		});

		if (response.status === STATUS_TOO_MANY_REQUESTS) {
			const { code } = (await response.json()) as ChatErrorResponse;
			throw new ChatError(code);
		}

		if (!response.ok || !response.body) {
			throw new ChatError(ChatErrorCode.Failed);
		}

		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		let rest = "";

		for (;;) {
			const { done, value } = await reader.read();

			if (done) {
				// The connection was lost before the end.
				throw new ChatError(ChatErrorCode.Failed);
			}

			const lines = (
				rest + decoder.decode(value, { stream: true })
			).split("\n");
			rest = lines.pop() ?? "";

			for (const line of lines) {
				const event = JSON.parse(line) as ChatEvent;

				if (event.type === "error") {
					throw new ChatError(event.code);
				}

				if (event.type === "end") {
					return;
				}

				onEvent(event);
			}
		}
	}
}

export default new AnalyticsApi();
