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
