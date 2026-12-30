import { type PushSubscription } from "web-push";
import type { Locale, UserRole } from "../../../shared/constants.ts";

export default class User {
	username: string;
	hash: string;
	locale: Locale;
	role: UserRole;
	subscriptions: PushSubscription[];
	// Included in the tokens of the user. Changes with the password, so that
	// earlier tokens stop working. Missing until the password is first changed.
	tokenId: string | undefined;

	constructor(
		username: string,
		hash: string,
		locale: Locale,
		role: UserRole,
		subscriptions: PushSubscription[],
		tokenId?: string
	) {
		this.username = username;
		this.hash = hash;
		this.locale = locale;
		this.role = role;
		this.subscriptions = subscriptions;
		this.tokenId = tokenId;
	}
}
