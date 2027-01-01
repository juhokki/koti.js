import { Router, type Request, type Response } from "express";
import type {
	SetupRequest,
	SetupStatus,
	UserErrorBody
} from "../../../../../../shared/api.ts";
import { isLocale } from "../../../../../../shared/constants.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_INTERNAL_SERVER_ERROR
} from "../../../../constants/Http.ts";
import logger from "../../../../util/log/logger.ts";
import type ServiceLocator from "../../../ServiceLocator.ts";
import UserError from "../../../user/UserError.ts";

// Creating the first admin. These work without logging in, so the service
// rejects the creation once there are users.
export default function (services: ServiceLocator) {
	const router = Router();
	const userService = services.getUserService();

	router.get("/", (req: Request, res: Response) => {
		res.send({
			required: userService.isSetupRequired()
		} satisfies SetupStatus);
	});

	router.post("/", (req: Request, res: Response) => {
		const { username, password, locale } = (req.body ?? {}) as Partial<
			Record<keyof SetupRequest, unknown>
		>;

		if (
			typeof username !== "string" ||
			typeof password !== "string" ||
			!isLocale(locale)
		) {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		try {
			res.send(
				userService.createFirstAdmin({ username, password, locale })
			);
		} catch (e) {
			if (e instanceof UserError) {
				logger.warn(e, "Rejected creating the first admin.");
				res.status(HTTP_BAD_REQUEST).send({
					message: e.message,
					code: e.code
				} satisfies UserErrorBody);
				return;
			}
			logger.error(e, "Failed to create the first admin.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	return router;
}
