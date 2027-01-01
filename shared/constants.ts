// Constants used by both the server and the frontend.

export const ActionTrigger = {
	OnChange: "onChange",
	OnInitialValue: "onInitialValue"
} as const;

export type ActionTrigger = (typeof ActionTrigger)[keyof typeof ActionTrigger];

export const AlarmType = {
	Stale: "stale",
	ValueUpperLimit: "value.upper-limit",
	ValueLowerLimit: "value.lower-limit"
} as const;

export type AlarmType = (typeof AlarmType)[keyof typeof AlarmType];

export const DeviceOnlineStatus = {
	ONLINE: "online",
	OFFLINE: "offline",
	UNKNOWN: "unknown"
} as const;

export type DeviceOnlineStatus =
	(typeof DeviceOnlineStatus)[keyof typeof DeviceOnlineStatus];

// Device types of the integrations. Each integration lists its own device
// types and their measurements, see IntegrationBase.getDeviceTypes.
export const DeviceType = {
	RuuviTag: "RuuviTag",
	RuuviAir: "RuuviAir",
	Doorbell: "Doorbell",
	SonoffRfBridge: "SonoffRfBridge",
	ShellyPlugS: "SHPLG-S",
	ShellyButton2: "SHBTN-2",
	MatterLight: "MatterLight",
	ElectricityPrice: "ElectricityPrice",
	OpenWeather: "OpenWeather",
	ToshibaAc: "ToshibaAc",
	LibreLinkUp: "LibreLinkUp"
} as const;

export type DeviceType = (typeof DeviceType)[keyof typeof DeviceType];

export const IntegrationType = {
	MatterIntegration: "MatterIntegration",
	ShellyIntegration: "ShellyIntegration",
	ToshibaAcIntegration: "ToshibaAcIntegration",
	RestApiIntegration: "RestApiIntegration",
	ElectricityPriceIntegration: "ElectricityPriceIntegration",
	OpenWeatherIntegration: "OpenWeatherIntegration",
	LibreLinkUpIntegration: "LibreLinkUpIntegration"
} as const;

export type IntegrationType =
	(typeof IntegrationType)[keyof typeof IntegrationType];

export function isIntegrationType(value: unknown): value is IntegrationType {
	return Object.values<unknown>(IntegrationType).includes(value);
}

export const MeasurementType = {
	Number: "number",
	String: "string",
	Boolean: "boolean",
	Counter: "counter"
} as const;

export type MeasurementType =
	(typeof MeasurementType)[keyof typeof MeasurementType];

export const ScheduleType = {
	Cron: "cron",
	Suncalc: "suncalc"
} as const;

export type ScheduleType = (typeof ScheduleType)[keyof typeof ScheduleType];

export const UserRole = {
	// Only for sending values, e.g. ruuvi-sensor. Cannot log in to the UI.
	Api: "api",
	// Everything except the system UI and its API.
	User: "user",
	Admin: "admin"
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export function isUserRole(value: unknown): value is UserRole {
	return Object.values<unknown>(UserRole).includes(value);
}

export const MIN_PASSWORD_LENGTH = 8;

// Reasons for rejecting a change to a user. The UI has a text for each.
export const UserErrorCode = {
	InvalidUsername: "invalidUsername",
	UsernameInUse: "usernameInUse",
	PasswordTooShort: "passwordTooShort",
	OwnRole: "ownRole",
	OwnDelete: "ownDelete",
	SetupDone: "setupDone"
} as const;

export type UserErrorCode = (typeof UserErrorCode)[keyof typeof UserErrorCode];

export function isUserErrorCode(value: unknown): value is UserErrorCode {
	return Object.values<unknown>(UserErrorCode).includes(value);
}

// Units of recipe ingredients. The UI has a text for each.
export const RecipeUnit = {
	Gram: "gram",
	Kilogram: "kilogram",
	Milliliter: "milliliter",
	Centiliter: "centiliter",
	Deciliter: "deciliter",
	Liter: "liter",
	Teaspoon: "teaspoon",
	Tablespoon: "tablespoon",
	Percent: "percent",
	Piece: "piece",
	Package: "package",
	Bag: "bag",
	Box: "box",
	Jar: "jar",
	Can: "can",
	Bottle: "bottle"
} as const;

export type RecipeUnit = (typeof RecipeUnit)[keyof typeof RecipeUnit];

export function isRecipeUnit(value: unknown): value is RecipeUnit {
	return Object.values<unknown>(RecipeUnit).includes(value);
}

// Languages of the UI.
export const Locale = {
	Finnish: "fi",
	English: "en"
} as const;

export type Locale = (typeof Locale)[keyof typeof Locale];

export function isLocale(value: unknown): value is Locale {
	return Object.values<unknown>(Locale).includes(value);
}

// Reasons for rejecting the configuration of devices and assets. The UI has a
// text for each, with the values given in ConfigErrorBody.
export const ConfigErrorCode = {
	DeviceNotFound: "deviceNotFound",
	MeasurementNotFound: "measurementNotFound",
	LinkedAssetNotFound: "linkedAssetNotFound",
	AssetCycle: "assetCycle",
	DuplicateAssetId: "duplicateAssetId",
	DuplicateDeviceId: "duplicateDeviceId",
	MissingIntegration: "missingIntegration",
	UnknownIntegration: "unknownIntegration",
	UnknownDeviceType: "unknownDeviceType",
	UnknownMeasurement: "unknownMeasurement",
	DuplicateMeasurement: "duplicateMeasurement",
	NotControllable: "notControllable",
	InvalidActionTrigger: "invalidActionTrigger",
	InvalidActionScript: "invalidActionScript",
	ActionScriptSyntaxError: "actionScriptSyntaxError",
	InvalidAlarmType: "invalidAlarmType",
	InvalidAlarmLimit: "invalidAlarmLimit",
	InvalidAlarmMinInterval: "invalidAlarmMinInterval",
	InvalidScheduleType: "invalidScheduleType",
	InvalidCronExpression: "invalidCronExpression",
	InvalidLocation: "invalidLocation",
	InvalidSunTime: "invalidSunTime"
} as const;

export type ConfigErrorCode =
	(typeof ConfigErrorCode)[keyof typeof ConfigErrorCode];

export function isConfigErrorCode(value: unknown): value is ConfigErrorCode {
	return Object.values<unknown>(ConfigErrorCode).includes(value);
}

// The level of a log entry is the number used by pino.
export const LOG_LEVELS = {
	trace: 10,
	debug: 20,
	info: 30,
	warn: 40,
	error: 50,
	fatal: 60
} as const;

// How important a finding of the analytics is.
export const FindingSeverity = {
	Info: "info",
	Warning: "warning"
} as const;

export type FindingSeverity =
	(typeof FindingSeverity)[keyof typeof FindingSeverity];

// What the AI can read.
export const AnalyticsTool = {
	GetDevices: "getDevices",
	GetHistory: "getHistory",
	GetAlarms: "getAlarms",
	GetFindings: "getFindings",
	GetLogs: "getLogs",
	GetMetrics: "getMetrics"
} as const;

export type AnalyticsTool = (typeof AnalyticsTool)[keyof typeof AnalyticsTool];

export function isAnalyticsTool(value: unknown): value is AnalyticsTool {
	return Object.values<unknown>(AnalyticsTool).includes(value);
}

// Reasons for not answering a question, or for an answer that was cut short.
export const ChatErrorCode = {
	// The previous question of the user is still being answered.
	Busy: "busy",
	DailyLimit: "dailyLimit",
	// The AI service declined to answer.
	Declined: "declined",
	// The answer ended too early, as it became too long.
	Incomplete: "incomplete",
	Failed: "failed"
} as const;

export type ChatErrorCode = (typeof ChatErrorCode)[keyof typeof ChatErrorCode];

export const MAX_CHAT_MESSAGE_LENGTH = 2000;
// Older messages of a chat are not sent to the AI.
export const MAX_CHAT_MESSAGES = 20;
