import type { ChatErrorCode } from "../../../../shared/constants.ts";

/** A question that is not answered because of the limits of the user. */
export default class ChatLimitError extends Error {
	readonly code: ChatErrorCode;

	constructor(code: ChatErrorCode) {
		super(`Question rejected: ${code}.`);

		this.code = code;
	}
}
