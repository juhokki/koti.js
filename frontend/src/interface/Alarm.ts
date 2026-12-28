import type { AlarmType } from "../../../shared/constants";

export interface Alarm {
	deviceId: string;
	deviceName: string;
	measurementId: string;
	measurementName: string;
	name: string;
	time: number;
	type: AlarmType;
}
