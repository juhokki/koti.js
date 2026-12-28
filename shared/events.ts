// Socket events between the server and the frontend.
import type * as Messages from "./messages.ts";
import type {
	Alarm,
	Asset,
	Device,
	ShoppingList,
	User,
	Value
} from "./model.ts";

export interface ServerEvents {
	[Messages.USER]: (user: User) => void;
	[Messages.DEVICES]: (devices: Device[]) => void;
	// The version identifies the assets and devices, see
	// SaveAssetsConfigRequest.
	[Messages.ASSETS]: (assets: Asset[], version: string) => void;
	// The latest values, sent on every connect.
	[Messages.VALUES]: (values: Value[]) => void;
	[Messages.VALUE_UPDATED]: (
		deviceId: string,
		measurementId: string,
		value: Value
	) => void;
	[Messages.ALARMS]: (alarms: Alarm[]) => void;
	[Messages.SHOPPINGLIST]: (shoppingList: ShoppingList) => void;
	[Messages.FAILED_INTEGRATIONS]: (names: string[]) => void;
}

export interface ClientEvents {
	[Messages.SHOPPINGLIST]: (
		shoppingList: ShoppingList,
		// Called with an HTTP status.
		callback: (status: number) => void
	) => void;
}
