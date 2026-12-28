import type { Alarm } from "../../../shared/model.ts";
import type { AlarmType } from "../../../shared/constants.ts";

export default class TriggeredAlarm implements Alarm {
	deviceId: string;
	deviceName: string;
	measurementId: string;
	measurementName: string;
	name: string;
	time: number;
	type: AlarmType;

	constructor(
		deviceId: string,
		deviceName: string,
		measurementId: string,
		measurementName: string,
		name: string,
		time: number,
		type: AlarmType
	) {
		this.deviceId = deviceId;
		this.deviceName = deviceName;
		this.measurementId = measurementId;
		this.measurementName = measurementName;
		this.name = name;
		this.time = time;
		this.type = type;
	}
}
