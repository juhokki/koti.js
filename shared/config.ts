// Configuration of assets and devices, as saved by the server.
import type {
	ActionTrigger,
	AlarmType,
	DeviceType,
	IntegrationType,
	ScheduleType
} from "./constants.ts";
import type { ValueType } from "./model.ts";

export interface ActionConfig {
	name: string;
	trigger: ActionTrigger;
	script: string;
}

export interface AlarmConfig {
	name: string;
	type: AlarmType;
	limit: number;
	// Shortest time between notifications of the alarm in milliseconds.
	// Without it, every trigger sends a notification.
	minInterval?: number;
}

export interface CronScheduleOptions {
	expression: string;
}

export interface SuncalcScheduleOptions {
	lat: number;
	lng: number;
	// A time of the suncalc library, e.g. sunset.
	property: string;
}

export interface ScheduleConfig {
	name: string;
	type: ScheduleType;
	options: CronScheduleOptions | SuncalcScheduleOptions;
	value: ValueType;
}

// Configurable parts of a measurement. The other properties come from the
// device type definition.
export interface MeasurementConfig {
	id: string;
	// Defaults to the name in the definition.
	name?: string;
	// Only false is allowed: turns off control of a controllable measurement.
	controllable?: boolean;
	actions?: ActionConfig[];
	alarms?: AlarmConfig[];
	schedules?: ScheduleConfig[];
}

export interface DeviceConfig {
	id: string;
	integration: IntegrationType;
	// One of the device types of the integration.
	type: DeviceType;
	name: string;
	icon: string;
	measurements: MeasurementConfig[];
}

export interface AssetConfig {
	id: string;
	name: string;
	icon: string;
	links?: string[];
	devices?: string[];
	summary?: {
		devices: {
			id: string;
			name: string;
			measurements: string[];
		}[];
	};
}
