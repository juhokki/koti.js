import type { PushSubscription } from "web-push";
import type { Locale, UserRole } from "../../../../shared/constants.ts";

export default interface UserConfig {
	username: string;
	hash: string;
	locale: Locale;
	role: UserRole;
	subscriptions?: PushSubscription[];
	tokenId?: string;
}
