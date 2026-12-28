export interface User {
	username: string;
	locale: string;
	role: UserRole;
}

export enum UserRole {
	Api = "api",
	User = "user",
	Admin = "admin"
}

export type LoginToken = string;
