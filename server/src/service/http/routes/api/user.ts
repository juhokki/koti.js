import type {
	ChangePasswordRequest,
	ChangePasswordResult,
	SetLocaleRequest,
	SubscribeStatus,
	UserErrorBody,
	WebPushKey
} from "../../../../../../shared/api.ts";
import { Router, type Request, type Response } from "express";
import type ServiceLocator from "../../../ServiceLocator.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_FORBIDDEN,
	HTTP_INTERNAL_SERVER_ERROR,
	HTTP_NO_CONTENT,
	HTTP_OK,
	HTTP_TOO_MANY_REQUESTS
} from "../../../../constants/Http.ts";
import type { PutWebPushSubscriptionRequest } from "../../requests/PutWebPushSubscriptionRequest.ts";
import type { PostWebPushSubscriptionRequest } from "../../requests/PostWebPushSubscriptionRequest.ts";
import type { DeleteWebPushSubscriptionRequest } from "../../requests/DeleteWebPushSubscriptionRequest.ts";
import type { AuthenticatedRequest } from "../../requests/AuthenticatedRequest.ts";
import { isLocale } from "../../../../../../shared/constants.ts";
import TooManyLoginsError from "../../../user/TooManyLoginsError.ts";
import UserError from "../../../user/UserError.ts";
import logger from "../../../../util/log/logger.ts";

export function getUser(
	req: AuthenticatedRequest<
		object,
		object,
		object,
		object,
		Record<string, unknown>
	>
) {
	if (!req.user) {
		throw new Error();
	}

	return req.user;
}

export default function (services: ServiceLocator) {
	const router = Router();
	const userService = services.getUserService();

	router.put("/user/locale", (req: Request, res: Response) => {
		const { locale } = (req.body ?? {}) as Partial<
			Record<keyof SetLocaleRequest, unknown>
		>;

		if (!isLocale(locale)) {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		try {
			userService.setUserLocale(getUser(req).username, locale);
			res.sendStatus(HTTP_NO_CONTENT);
		} catch (e) {
			logger.error(e, "Failed to change locale.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	router.put("/user/password", (req: Request, res: Response) => {
		const { currentPassword, newPassword } = (req.body ?? {}) as Partial<
			Record<keyof ChangePasswordRequest, unknown>
		>;

		if (
			typeof currentPassword !== "string" ||
			typeof newPassword !== "string"
		) {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		const { username } = getUser(req);

		try {
			userService.verifyBasic(username, currentPassword, req.ip ?? "");
		} catch (e) {
			logger.warn(e, "Rejected the current password.");
			res.sendStatus(
				e instanceof TooManyLoginsError
					? HTTP_TOO_MANY_REQUESTS
					: HTTP_FORBIDDEN
			);
			return;
		}

		try {
			res.send({
				token: userService.changePassword(username, newPassword)
			} satisfies ChangePasswordResult);
		} catch (e) {
			if (e instanceof UserError) {
				res.status(HTTP_BAD_REQUEST).send({
					message: e.message,
					code: e.code
				} satisfies UserErrorBody);
				return;
			}
			logger.error(e, "Failed to change password.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	// The public key that browsers need for a subscription.
	router.get("/user/web-push", (req: Request, res: Response) => {
		res.send({
			publicKey: services.getPushApiService().getPublicKey()
		} satisfies WebPushKey);
	});

	router.put(
		"/user/web-push",
		(req: PutWebPushSubscriptionRequest, res: Response) => {
			try {
				const user = getUser(req);
				const subscription = req.body;
				const isSubcribed = userService.getUserSubscriptionStatus(
					user.username,
					subscription
				);
				res.send({ status: isSubcribed } satisfies SubscribeStatus);
			} catch (e) {
				logger.error(e, "Failed to get subscription.");
				res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
			}
		}
	);

	router.post(
		"/user/web-push",
		(req: PostWebPushSubscriptionRequest, res: Response) => {
			try {
				const user = getUser(req);
				const subscription = req.body;
				userService.addUserSubscription(user.username, subscription);
				res.sendStatus(HTTP_OK);
			} catch (e) {
				logger.error(e, "Failed to add subscription.");
				res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
			}
		}
	);

	router.delete(
		"/user/web-push",
		(req: DeleteWebPushSubscriptionRequest, res: Response) => {
			try {
				const user = getUser(req);
				const subscription = req.body;
				userService.deleteUserSubscription(user.username, subscription);
				res.sendStatus(HTTP_OK);
			} catch (e) {
				logger.error(e, "Failed to delete subscription.");
				res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
			}
		}
	);

	return router;
}
