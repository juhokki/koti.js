// Data the server sends to the frontend.
import type { ActionConfig, AlarmConfig, ScheduleConfig } from "./config.ts";
import type {
	AlarmType,
	DeviceOnlineStatus,
	DeviceType,
	IntegrationType,
	Locale,
	MeasurementType,
	UserRole
} from "./constants.ts";

export type ValueType = string | boolean | number;

export interface Value {
	deviceId: string;
	measurementId: string;
	// Null when there is no value at the moment, e.g. a price not yet known.
	value: ValueType | null;
	time: number;
}

export interface AssetSummaryDevice {
	deviceId: string;
	displayName: string;
	measurementIds: string[];
}

export interface AssetSummary {
	devices: AssetSummaryDevice[];
}

export interface Asset {
	id: string;
	name: string;
	icon: string;
	links: string[];
	deviceIds: string[];
	summary: AssetSummary | null;
}

export interface Measurement {
	deviceId: string;
	id: string;
	name: string;
	type: MeasurementType;
	unit: string;
	icon: string;
	controllable: boolean;
	min?: number;
	max?: number;
	steps?: number[];
	actions: ActionConfig[];
	alarms: AlarmConfig[];
	schedules: ScheduleConfig[];
	disabled: boolean;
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

// A measurement a device type can have. Everything but the name is fixed by
// the integration.
export interface MeasurementDefinition {
	id: string;
	// Default name, can be changed in the device configuration.
	name: string;
	type: MeasurementType;
	unit: string;
	icon: string;
	// Whether the measurement can be controlled. Control can be turned off per
	// device in the configuration.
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

// An alarm that has been triggered.
export interface Alarm {
	deviceId: string;
	deviceName: string;
	measurementId: string;
	measurementName: string;
	name: string;
	time: number;
	type: AlarmType;
}

// The user who has logged in.
export interface User {
	username: string;
	// Language of the UI.
	locale: Locale;
	role: UserRole;
}

export interface RecipeIngredient {
	amount: string;
	// A RecipeUnit, or "" for none. Other units are shown as they are.
	unit: string;
	name: string;
}

export interface RecipeInput {
	title: string;
	ingredients: RecipeIngredient[];
	steps: string[];
}

export interface Recipe extends RecipeInput {
	id: string;
	owner: string;
}

export interface ShoppingListItem {
	id: string;
	text: string;
	crossed: boolean;
}

export interface ShoppingList {
	// Changes with every update. An update based on another one is rejected.
	update: string;
	items: ShoppingListItem[];
}
