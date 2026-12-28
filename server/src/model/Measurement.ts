import type { Measurement as SharedMeasurement } from "../../../shared/model.ts";
import type {
	ActionConfig,
	AlarmConfig,
	ScheduleConfig
} from "../../../shared/config.ts";
import { MeasurementType } from "../../../shared/constants.ts";

export default class Measurement implements SharedMeasurement {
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
	disabled = false;

	constructor(
		deviceId: string,
		id: string,
		name: string,
		type: MeasurementType,
		unit: string,
		icon: string,
		controllable = false,
		min?: number,
		max?: number,
		actions: ActionConfig[] = [],
		alarms: AlarmConfig[] = [],
		schedules: ScheduleConfig[] = [],
		steps?: number[]
	) {
		this.deviceId = deviceId;
		this.id = id;
		this.name = name;
		this.type = type;
		this.unit = unit;
		this.icon = icon;
		this.controllable = controllable;
		this.min = min;
		this.max = max;
		this.steps = steps;
		this.actions = actions;
		this.alarms = alarms;
		this.schedules = schedules;
	}

	getDisabled(): boolean {
		return this.disabled;
	}

	setDisabled(disabled: boolean) {
		this.disabled = disabled;
	}
}
