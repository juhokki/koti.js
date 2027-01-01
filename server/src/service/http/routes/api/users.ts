import { Router, type Request, type Response } from "express";
import type {
	CreateUserRequest,
	UpdateUserRequest,
	UserErrorBody
} from "../../../../../../shared/api.ts";
import { isLocale, isUserRole } from "../../../../../../shared/constants.ts";
import type { User } from "../../../../../../shared/model.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_CREATED,
	HTTP_INTERNAL_SERVER_ERROR,
	HTTP_NO_CONTENT,
	HTTP_NOT_FOUND
} from "../../../../constants/Http.ts";
import logger from "../../../../util/log/logger.ts";
import type ServiceLocator from "../../../ServiceLocator.ts";
import UserError from "../../../user/UserError.ts";
import UserNotFoundError from "../../../user/UserNotFoundError.ts";
import { getUser } from "./user.ts";

type UsernameRequest = Request<{ username: string }>;

function parseUpdate(body: unknown): UpdateUserRequest | null {
	const { role, locale, password } = (body ?? {}) as Partial<
		Record<keyof UpdateUserRequest, unknown>
	>;

	if (
		!isUserRole(role) ||
		!isLocale(locale) ||
		(password !== undefined && typeof password !== "string")
	) {
		return null;
	}

	return { role, locale, ...(password !== undefined && { password }) };
}

function parseCreate(body: unknown): CreateUserRequest | null {
	const { username } = (body ?? {}) as Partial<
		Record<keyof CreateUserRequest, unknown>
	>;
	const user = parseUpdate(body);

	if (user?.password === undefined || typeof username !== "string") {
		return null;
	}

	return { ...user, username, password: user.password };
}

function sendError(error: unknown, res: Response) {
	if (error instanceof UserNotFoundError) {
		res.sendStatus(HTTP_NOT_FOUND);
		return;
	}

	if (error instanceof UserError) {
		logger.warn(error, "Rejected a change to a user.");
		res.status(HTTP_BAD_REQUEST).send({
			message: error.message,
			code: error.code
		} satisfies UserErrorBody);
		return;
	}

	logger.error(error, "Failed to change a user.");
	res.status(HTTP_INTERNAL_SERVER_ERROR).send({
		message: error instanceof Error ? error.message : String(error)
	} satisfies UserErrorBody);
}

// User management. Paths below /system are only for admins.
export default function (services: ServiceLocator) {
	const router = Router();
	const userService = services.getUserService();

	router.get("/system/users", (req: Request, res: Response) => {
		res.send(userService.getUserPayloads() satisfies User[]);
	});

	router.post("/system/users", (req: Request, res: Response) => {
		const user = parseCreate(req.body);

		if (!user) {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		try {
			userService.createUser(user);
			res.sendStatus(HTTP_CREATED);
		} catch (e) {
			sendError(e, res);
		}
	});

	router.put(
		"/system/users/:username",
		(req: UsernameRequest, res: Response) => {
			const user = parseUpdate(req.body);

			if (!user) {
				res.sendStatus(HTTP_BAD_REQUEST);
				return;
			}

			try {
				userService.updateUser(
					req.params.username,
					user,
					getUser(req).username
				);
				res.sendStatus(HTTP_NO_CONTENT);
			} catch (e) {
				sendError(e, res);
			}
		}
	);

	router.delete(
		"/system/users/:username",
		(req: UsernameRequest, res: Response) => {
			try {
				userService.deleteUser(
					req.params.username,
					getUser(req).username
				);
				res.sendStatus(HTTP_NO_CONTENT);
			} catch (e) {
				sendError(e, res);
			}
		}
	);

	return router;
}
