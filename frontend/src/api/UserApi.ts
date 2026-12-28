import type { SetLocaleRequest } from "../../../shared/api";
import type { Locale } from "../../../shared/constants";
import AuthUtil from "../util/AuthUtil";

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
}

export default new UserApi();
