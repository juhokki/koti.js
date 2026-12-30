import type { Value as SharedValue } from "../../../shared/model.ts";
import type { ValueType } from "../../../shared/model.ts";

export default class Value implements SharedValue {
	deviceId: string;
	measurementId: string;
	value: ValueType | null;
	time: number;

	constructor(
		deviceId: string,
		measurementId: string,
		value: ValueType | null,
		time = Date.now()
	) {
		this.deviceId = deviceId;
		this.measurementId = measurementId;
		this.value = value;
		this.time = time;
	}
}
