import { Router, type Request, type Response } from "express";
import type {
	AnalyticsState,
	ChatErrorResponse,
	ChatEvent,
	ChatMessage
} from "../../../../../../shared/api.ts";
import { MAX_CHAT_MESSAGE_LENGTH } from "../../../../../../shared/constants.ts";
import type { User } from "../../../../../../shared/model.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_CONFLICT,
	HTTP_NO_CONTENT,
	HTTP_TOO_MANY_REQUESTS
} from "../../../../constants/Http.ts";
import ChatLimitError from "../../../analytics/ChatLimitError.ts";
import type ServiceLocator from "../../../ServiceLocator.ts";
import { requireAdmin } from "../../middleware/role.ts";

function isChatMessage(value: unknown): value is ChatMessage {
	const { role, text } = (value ?? {}) as Record<string, unknown>;

	return (
		typeof text === "string" &&
		text.trim() !== "" &&
		(role === "assistant" ||
			(role === "user" && text.length <= MAX_CHAT_MESSAGE_LENGTH))
	);
}

function parseMessages(body: unknown): ChatMessage[] | null {
	const { messages } = (body ?? {}) as Record<string, unknown>;

	return Array.isArray(messages) &&
		messages.every(isChatMessage) &&
		messages.at(-1)?.role === "user"
		? messages
		: null;
}

export default function (services: ServiceLocator) {
	const router = Router();

	router.get("/analytics", (req: Request, res: Response) => {
		res.send(
			services.getAnalyticsService().getState() satisfies AnalyticsState
		);
	});

	router.post(
		"/analytics/check",
		requireAdmin,
		(req: Request, res: Response) => {
			res.sendStatus(
				services.getAnalyticsService().startCheck()
					? HTTP_NO_CONTENT
					: HTTP_CONFLICT
			);
		}
	);

	router.post("/analytics/chat", async (req: Request, res: Response) => {
		const analyticsService = services.getAnalyticsService();
		const messages = parseMessages(req.body);

		if (!messages) {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		if (!analyticsService.getState().configured) {
			res.sendStatus(HTTP_CONFLICT);
			return;
		}

		// Stops the AI when the user leaves.
		const controller = new AbortController();
		res.on("close", () => {
			controller.abort();
		});

		// Sent as it is written: no compression here or buffering in a proxy.
		res.set({
			"Content-Type": "application/x-ndjson; charset=utf-8",
			"Cache-Control": "no-cache, no-transform",
			"X-Accel-Buffering": "no"
		});

		try {
			await analyticsService.chat(
				(req as Request & { user: User }).user,
				messages,
				controller.signal,
				(event: ChatEvent) => {
					res.write(`${JSON.stringify(event)}\n`);
				}
			);
			res.end();
		} catch (e) {
			if (!(e instanceof ChatLimitError)) {
				throw e;
			}

			res.status(HTTP_TOO_MANY_REQUESTS)
				.type("json")
				.send({ code: e.code } satisfies ChatErrorResponse);
		}
	});

	return router;
}
