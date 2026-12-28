import type { UserRole } from "../../../../shared/constants.ts";

export default interface UserPayload {
	username: string;
	locale: string;
	role: UserRole;
}
