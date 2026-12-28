import type UserRole from "../../constants/UserRole.ts";

export default interface UserPayload {
	username: string;
	locale: string;
	role: UserRole;
}
