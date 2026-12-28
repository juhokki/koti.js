// Request and response bodies of the HTTP API.
import type { AssetConfig, DeviceConfig } from "./config.ts";
import type { ConfigErrorCode, IntegrationType, Locale } from "./constants.ts";
import type { DeviceTypeDefinition, Value } from "./model.ts";

export interface LoginRequest {
	username: string;
	password: string;
}

// The time defaults to the time of the request.
export type PostValuesRequest = (Omit<Value, "time"> &
	Partial<Pick<Value, "time">>)[];

export type ControlValueRequest = Omit<Value, "time">;

export interface ExecuteActionRequest {
	deviceId: string;
	measurementId: string;
	name: string;
	trigger: string;
}

export interface ExecuteActionResult {
	ok: boolean;
	error?: string;
}

export interface SaveAssetsConfigRequest {
	devices: DeviceConfig[];
	assets: AssetConfig[];
	// Version of the assets and devices the changes are based on.
	version: string | undefined;
}

// Sent when the devices and assets are rejected.
export interface ConfigErrorBody {
	// In English, also for the log.
	message: string;
	// Missing when the reason is not in the configuration, e.g. a full disk.
	code?: ConfigErrorCode;
	// Values for the text of the code, e.g. the ID of the device.
	values?: Record<string, string>;
}

export interface IntegrationDeviceTypes {
	integration: IntegrationType;
	deviceTypes: DeviceTypeDefinition[];
}

export interface DiskState {
	size: number;
	free: number;
}

export interface SystemState {
	disk: DiskState;
	uptime: number;
	integrations: string[];
	services: string[];
}

// A parameter of a service or an integration.
export interface Parameter {
	name: string;
	value: string | number;
}

// A service or an integration.
export interface ParametersInfo {
	name: string;
	parameters: Parameter[];
}

export interface WebPushKey {
	publicKey: string;
}

export interface SubscribeStatus {
	status: boolean;
}

export interface SetLocaleRequest {
	locale: Locale;
}

export interface AppendShoppingListItemsRequest {
	items: string[];
}

export type LogLevelName =
	"trace" | "debug" | "info" | "warn" | "error" | "fatal";

export interface LogEntry {
	level: number;
	time: number;
	msg?: string;
	err?: {
		stack?: string;
	};
	[key: string]: unknown;
}

export interface LogPage {
	entries: LogEntry[];
}
