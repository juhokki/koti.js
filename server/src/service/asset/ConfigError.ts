import type { ConfigErrorCode } from "../../../../shared/constants.ts";

// An error in the configuration of devices and assets. The message is for the
// log, and the UI shows its own text for the code and the values.
export default class ConfigError extends Error {
	readonly code: ConfigErrorCode;
	readonly values: Record<string, string>;

	constructor(
		code: ConfigErrorCode,
		message: string,
		values: Record<string, string> = {},
		cause?: unknown
	) {
		super(message, { cause });
		this.code = code;
		this.values = values;
	}
}
