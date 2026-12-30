import type { CreateUserRequest, UpdateUserRequest } from "../../../shared/api";
import type { User } from "../../../shared/model";
import AuthUtil from "../util/AuthUtil";
import { throwUserError } from "./UserError";

const URL = "/api/system/users";

// User management, only for admins.
class UsersApi {
	private async request(
		method: string,
		url: string,
		body?: object
	): Promise<Response> {
		const response = await fetch(url, {
			method,
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				...(body && { "Content-Type": "application/json" })
			},
			...(body && { body: JSON.stringify(body) })
		});

		return response.ok ? response : throwUserError(response);
	}

	private getUrl(username: string) {
		return `${URL}/${encodeURIComponent(username)}`;
	}

	async getUsers(): Promise<User[]> {
		const response = await this.request("GET", URL);

		return (await response.json()) as User[];
	}

	async createUser(user: CreateUserRequest): Promise<void> {
		await this.request("POST", URL, user);
	}

	async updateUser(username: string, user: UpdateUserRequest): Promise<void> {
		await this.request("PUT", this.getUrl(username), user);
	}

	async deleteUser(username: string): Promise<void> {
		await this.request("DELETE", this.getUrl(username));
	}
}

export default new UsersApi();
