import { type PushSubscription } from "web-push";
import type { Locale, UserRole } from "../../../shared/constants.ts";

export default class User {
	username: string;
	hash: string;
	locale: Locale;
	role: UserRole;
	subscriptions: PushSubscription[];

	constructor(
		username: string,
		hash: string,
		locale: Locale,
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
