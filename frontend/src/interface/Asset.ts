import { AlarmType } from "./Alarm";
import { ValueType } from "./Value";

export interface Asset {
	id: string;
	name: string;
	icon: string;
	links?: string[];
	deviceIds: string[];
	summary?: {
		devices: {
			deviceId: string;
			displayName: string;
			measurementIds: string[];
		}[];
	} | null;
}

export interface Device {
	id: string;
	integration: IntegrationType;
	type: DeviceType;
	name: string;
	icon: string;
	measurements: Measurement[];
	onlineStatus: DeviceOnlineStatus;
}

// Configuration of an asset, as saved by the server.
export interface AssetConfig {
	id: string;
	name: string;
	icon: string;
	links: string[];
	devices: string[];
	summary?: {
		devices: {
			id: string;
			name: string;
			measurements: string[];
		}[];
	};
}

// Configuration of a device, as saved by the server. The other properties of
// measurements come from the device type.
export interface DeviceConfig {
	id: string;
	integration: IntegrationType;
	type: DeviceType;
	name: string;
	icon: string;
	measurements: {
		id: string;
		name: string;
		// Only false is allowed: turns off control.
		controllable?: false;
		actions: ActionConfig[];
		alarms: AlarmConfig[];
		schedules: ScheduleConfig[];
	}[];
}

export enum IntegrationType {
	MatterIntegration = "MatterIntegration",
	ShellyIntegration = "ShellyIntegration",
	ToshibaAcIntegration = "ToshibaAcIntegration",
	RestApiIntegration = "RestApiIntegration",
	ElectricityPriceIntegration = "ElectricityPriceIntegration",
	OpenWeatherIntegration = "OpenWeatherIntegration",
	LibreLinkUpIntegration = "LibreLinkUpIntegration"
}

export enum DeviceType {
	RuuviTag = "RuuviTag",
	RuuviAir = "RuuviAir",
	Doorbell = "Doorbell",
	SonoffRfBridge = "SonoffRfBridge",
	ShellyPlugS = "SHPLG-S",
	ShellyButton2 = "SHBTN-2",
	MatterLight = "MatterLight",
	ElectricityPrice = "ElectricityPrice",
	OpenWeather = "OpenWeather",
	ToshibaAc = "ToshibaAc",
	LibreLinkUp = "LibreLinkUp"
}

export interface Measurement {
	deviceId: string;
	id: string;
	name: string;
	type: MeasurementType;
	unit: string;
	icon: string;
	controllable: boolean;
	min: number | undefined;
	max: number | undefined;
	steps?: number[];
	actions: ActionConfig[];
	alarms: AlarmConfig[];
	schedules: ScheduleConfig[];
	disabled: boolean;
}

// A measurement a device type can have. Everything but the name is fixed by
// the integration.
export interface MeasurementDefinition {
	id: string;
	name: string;
	type: MeasurementType;
	unit: string;
	icon: string;
	controllable?: boolean;
	min?: number;
	max?: number;
	steps?: number[];
}

export interface DeviceTypeDefinition {
	type: DeviceType;
	name: string;
	measurements: MeasurementDefinition[];
}

export interface IntegrationDeviceTypes {
	integration: IntegrationType;
	deviceTypes: DeviceTypeDefinition[];
}

export enum DeviceOnlineStatus {
	ONLINE = "online",
	OFFLINE = "offline",
	UNKNOWN = "unknown"
}

export enum MeasurementType {
	Number = "number",
	String = "string",
	Boolean = "boolean",
	Counter = "counter"
}

export interface ActionConfig {
	name: string;
	trigger: ActionTrigger;
	script: string;
}

export enum ActionTrigger {
	OnChange = "onChange",
	OnInitialValue = "onInitialValue"
}

export interface AlarmConfig {
	name: string;
	type: AlarmType;
	limit: number;
}

export enum ScheduleType {
	Cron = "cron",
	Suncalc = "suncalc"
}

export interface CronScheduleOptions {
	expression: string;
}

export interface SuncalcScheduleOptions {
	lat: number;
	lng: number;
	property: string;
}

export interface ScheduleConfig {
	name: string;
	type: ScheduleType;
	options: CronScheduleOptions | SuncalcScheduleOptions;
	value: ValueType;
}
