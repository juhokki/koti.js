import type { SetupRequest, SetupStatus } from "../../../shared/api";
import { throwUserError } from "./UserError";

const URL = "/user/setup";

// Creating the first admin, before anyone can log in.
class SetupApi {
	async isRequired(): Promise<boolean> {
		const response = await fetch(URL);

		if (!response.ok) {
			throw new Error("Failed to check whether setup is required");
		}

		return ((await response.json()) as SetupStatus).required;
	}

	// Returns a token, like when logging in.
	async createAdmin(admin: SetupRequest): Promise<string> {
		const response = await fetch(URL, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(admin)
		});

		return response.ok ? response.text() : throwUserError(response);
	}
}

export default new SetupApi();
