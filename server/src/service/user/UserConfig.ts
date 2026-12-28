import type { PushSubscription } from "web-push";
import type UserRole from "../../constants/UserRole.ts";

export default interface UserConfig {
	username: string;
	hash: string;
	locale: string;
	role: UserRole;
	subscriptions?: PushSubscription[];
}
