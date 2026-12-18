import { Router, type Response } from "express";
import type ServiceLocator from "../../../ServiceLocator.ts";
import {
	HTTP_TOO_MANY_REQUESTS,
	HTTP_UNAUTHORIZED
} from "../../../../constants/Http.ts";
import type { PostLoginRequest } from "../../requests/PostLoginRequest.ts";
import logger from "../../../../util/logger.ts";

export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;

interface FailedLogins {
	count: number;
	firstFailure: number;
}

export default function (services: ServiceLocator) {
	const router = Router();
	const failedLogins = new Map<string, FailedLogins>();

	const getFailures = (key: string, now: number) => {
		const failures = failedLogins.get(key);

		if (failures && now - failures.firstFailure > FAILED_LOGIN_WINDOW_MS) {
			failedLogins.delete(key);
			return undefined;
		}

		return failures;
	};

	router.post("/", (req: PostLoginRequest, res: Response) => {
		const now = Date.now();
		const username = (
			req.body as Partial<PostLoginRequest["body"]> | undefined
		)?.username;
		const key = `${req.ip ?? ""}:${String(username).toLowerCase()}`;

		if ((getFailures(key, now)?.count ?? 0) >= MAX_FAILED_LOGINS) {
			logger.warn({ username }, "Too many failed login attempts.");
			res.sendStatus(HTTP_TOO_MANY_REQUESTS);
			return;
		}

		try {
			const userService = services.getUserService();
			const token = userService.authenticate(
				req.body.username,
				req.body.password
			);
			failedLogins.delete(key);
			res.send(token);
		} catch (error) {
			logger.error(error, "Failed to authenticate user");

			const failures = getFailures(key, now) ?? {
				count: 0,
				firstFailure: now
			};
			failures.count++;
			failedLogins.set(key, failures);

			res.sendStatus(HTTP_UNAUTHORIZED);
		}
	});

	return router;
}
