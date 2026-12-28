import type { PushSubscription } from "web-push";
import type { UserRole } from "../../../../shared/constants.ts";

export default interface UserConfig {
	username: string;
	hash: string;
	locale: string;
	role: UserRole;
	subscriptions?: PushSubscription[];
}
