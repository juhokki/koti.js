import { type PushSubscription } from "web-push";
import type { UserRole } from "../../../shared/constants.ts";

export default class User {
	username: string;
	hash: string;
	locale: string;
	role: UserRole;
	subscriptions: PushSubscription[];

	constructor(
		username: string,
		hash: string,
		locale: string,
		role: UserRole,
		subscriptions: PushSubscription[]
	) {
		this.username = username;
		this.hash = hash;
		this.locale = locale;
		this.role = role;
		this.subscriptions = subscriptions;
	}
}
