import { Router, type Response } from "express";
import type ServiceLocator from "../../../ServiceLocator.ts";
import {
	HTTP_TOO_MANY_REQUESTS,
	HTTP_UNAUTHORIZED
} from "../../../../constants/Http.ts";
import type { PostLoginRequest } from "../../requests/PostLoginRequest.ts";
import TooManyLoginsError from "../../../user/TooManyLoginsError.ts";
import logger from "../../../../util/log/logger.ts";

export default function (services: ServiceLocator) {
	const router = Router();

	router.post("/", (req: PostLoginRequest, res: Response) => {
		try {
			const token = services
				.getUserService()
				.authenticate(
					req.body.username,
					req.body.password,
					req.ip ?? ""
				);
			res.send(token);
		} catch (error) {
			logger.error(error, "Failed to authenticate user");
			res.sendStatus(
				error instanceof TooManyLoginsError
					? HTTP_TOO_MANY_REQUESTS
					: HTTP_UNAUTHORIZED
			);
		}
	});

	return router;
}
