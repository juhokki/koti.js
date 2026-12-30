import type { UserErrorBody } from "../../../shared/api";
import { isUserErrorCode, type UserErrorCode } from "../../../shared/constants";

// The server has rejected a change to a user. The code has a text in
// users.errors of the translations.
export default class UserError extends Error {
	readonly code: UserErrorCode | "wrongPassword" | "tooManyAttempts";

	constructor(code: UserError["code"]) {
		super(code);
		this.code = code;
	}
}

// Throws a UserError if the reason is known, and otherwise the message of the
// server.
export async function throwUserError(response: Response): Promise<never> {
	const body = (await response
		.json()
		.catch(() => null)) as Partial<UserErrorBody> | null;

	if (isUserErrorCode(body?.code)) {
		throw new UserError(body.code);
	}

	throw new Error(
		body?.message ?? `Request failed with status ${String(response.status)}`
	);
}
