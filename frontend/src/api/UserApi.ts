import type {
	ChangePasswordRequest,
	ChangePasswordResult,
	SetLocaleRequest
} from "../../../shared/api";
import type { Locale } from "../../../shared/constants";
import AuthUtil from "../util/AuthUtil";
import UserError, { throwUserError } from "./UserError";

class UserApi {
	async setLocale(locale: Locale): Promise<void> {
		const response = await fetch("/api/user/locale", {
			method: "PUT",
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				"Content-Type": "application/json"
			},
			body: JSON.stringify({ locale } satisfies SetLocaleRequest)
		});

		if (!response.ok) {
			throw new Error(
				`Request failed with status ${String(response.status)}`
			);
		}
	}

	// Returns a new token. The earlier tokens of the user no longer work.
	async changePassword(
		currentPassword: string,
		newPassword: string
	): Promise<string> {
		const response = await fetch("/api/user/password", {
			method: "PUT",
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				currentPassword,
				newPassword
			} satisfies ChangePasswordRequest)
		});

		if (response.status === 403) {
			throw new UserError("wrongPassword");
		}
		if (response.status === 429) {
			throw new UserError("tooManyAttempts");
		}
		if (!response.ok) {
			return throwUserError(response);
		}

		return ((await response.json()) as ChangePasswordResult).token;
	}
}

export default new UserApi();
