import type { NextFunction, Request, Response } from "express";
import { HTTP_FORBIDDEN } from "../../../constants/Http.ts";
import { UserRole } from "../../../../../shared/constants.ts";
import type { User as UserPayload } from "../../../../../shared/model.ts";

function getRole(req: Request) {
	return (req as Request & { user?: UserPayload }).user?.role;
}

/** Lets users of the api role only send values. */
export function restrictApiRole(
	req: Request,
	res: Response,
	next: NextFunction
): void {
	const sendsValues = req.method === "POST" && req.path === "/values";

	if (getRole(req) === UserRole.Api && !sendsValues) {
		res.sendStatus(HTTP_FORBIDDEN);
		return;
	}

	next();
}

export function requireAdmin(
	req: Request,
	res: Response,
	next: NextFunction
): void {
	if (getRole(req) !== UserRole.Admin) {
		res.sendStatus(HTTP_FORBIDDEN);
		return;
	}

	next();
}
