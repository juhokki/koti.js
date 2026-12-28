import type { UserRole } from "../../../shared/constants";

export interface User {
	username: string;
	locale: string;
	role: UserRole;
}

export type LoginToken = string;
