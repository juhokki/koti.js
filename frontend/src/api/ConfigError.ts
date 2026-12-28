import type { ConfigErrorCode } from "../../../shared/constants";

// The server has rejected the configuration of devices and assets. The code
// has a text in configErrors of the translations.
export default class ConfigError extends Error {
	readonly code: ConfigErrorCode;
	readonly values: Record<string, string>;

	constructor(
		code: ConfigErrorCode,
		message: string,
		values: Record<string, string> = {}
	) {
		super(message);
		this.code = code;
		this.values = values;
	}
}
