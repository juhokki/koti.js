import type { LoginRequest } from "../../../shared/api";

class LoginApi {
	async login(username: string, password: string): Promise<string> {
		const url = "/user/login";
		const options = {
			method: "POST",
			body: JSON.stringify({ username, password } satisfies LoginRequest),
			headers: {
				"Content-Type": "application/json"
			}
		};

		const response = await fetch(url, options);

		if (response.status !== 200) {
			throw new Error("Login failed");
		}

		return await response.text();
	}
}

export default new LoginApi();
