// Request and response bodies of the HTTP API.
import type { AssetConfig, DeviceConfig } from "./config.ts";
import type {
	AnalyticsTool,
	ChatErrorCode,
	ConfigErrorCode,
	FindingSeverity,
	IntegrationType,
	Locale,
	LOG_LEVELS,
	UserErrorCode,
	UserRole
} from "./constants.ts";
import type { DeviceTypeDefinition, Value, ValueType } from "./model.ts";

export interface LoginRequest {
	username: string;
	password: string;
}

// Values without a value (null) are only written by the server.
export interface ControlValueRequest extends Omit<Value, "time"> {
	value: ValueType;
}

// The time defaults to the time of the request.
export type PostValuesRequest = (ControlValueRequest &
	Partial<Pick<Value, "time">>)[];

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

// Something the AI has noticed.
export interface Finding {
	id: string;
	time: number;
	severity: FindingSeverity;
	// The device and the measurement it is about, if any.
	deviceId: string | null;
	measurementId: string | null;
	title: Record<Locale, string>;
	description: Record<Locale, string>;
}

export interface AnalyticsState {
	// False when the settings or the API key are missing.
	configured: boolean;
	checking: boolean;
	lastCheck: { time: number; failed: boolean } | null;
	// Newest first.
	findings: Finding[];
}

export interface ChatMessage {
	role: "user" | "assistant";
	text: string;
}

export interface ChatRequest {
	// Oldest first. The last one is the question.
	messages: ChatMessage[];
}

// The answer is sent as lines of JSON, one event on each. Without an end or
// an error the connection was lost.
export type ChatEvent =
	| { type: "text"; text: string }
	// Replaces all text sent so far, when a part of the answer starts over.
	| { type: "replace"; text: string }
	| { type: "tool"; name: AnalyticsTool }
	| { type: "end" }
	| { type: "error"; code: ChatErrorCode };

export interface ChatErrorResponse {
	code: ChatErrorCode;
}

// State of the server at a time. Counts are from the minute before it.
export interface MetricsSample {
	time: number;
	// CPU use of Koti, % of one core. Null when not yet known.
	cpu: number | null;
	// Average system load of the last minute.
	load: number;
	// Bytes used by Koti.
	processMemory: number;
	// % of the memory of the system in use.
	systemMemory: number;
	// % of the disk. Null when it could not be read.
	freeDisk: number | null;
	incomingValues: number;
	// Values waiting for the database.
	waitingValues: number;
	requests: number;
	// Requests with an HTTP status of 400 or higher.
	failedRequests: number;
	// Average in milliseconds. Null without requests.
	responseTime: number | null;
	// Open connections of browsers.
	connections: number;
	warnings: number;
	errors: number;
}

export interface MetricsState {
	// Oldest first.
	samples: MetricsSample[];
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

export interface UpdateUserRequest {
	role: UserRole;
	locale: Locale;
	// Without it the password is not changed.
	password?: string;
}

export interface CreateUserRequest extends UpdateUserRequest {
	username: string;
	password: string;
}

// Whether the first admin has not been created yet.
export interface SetupStatus {
	required: boolean;
}

// Creates the first admin. The response is a token, like when logging in.
export type SetupRequest = Omit<CreateUserRequest, "role">;

// Sent when a change to a user is rejected.
export interface UserErrorBody {
	// In English, also for the log.
	message: string;
	// Missing when the reason is not in the request, e.g. a full disk.
	code?: UserErrorCode;
}

export interface ChangePasswordRequest {
	currentPassword: string;
	newPassword: string;
}

// The earlier tokens of the user no longer work.
export interface ChangePasswordResult {
	token: string;
}

export interface AppendShoppingListItemsRequest {
	items: string[];
}

export type LogLevelName = keyof typeof LOG_LEVELS;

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
