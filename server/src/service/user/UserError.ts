import type { UserErrorCode } from "../../../../shared/constants.ts";

// A change to a user is not allowed. The message is for the log, and the UI
// shows its own text for the code.
export default class UserError extends Error {
	readonly code: UserErrorCode;

	constructor(code: UserErrorCode, message: string) {
		super(message);
		this.code = code;
	}
}
