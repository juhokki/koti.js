import type { AlarmConfig } from "../../../../../shared/config.ts";
import type Measurement from "../../../model/Measurement.ts";
import type Value from "../../../model/Value.ts";
import AlarmCheckerBase from "./AlarmCheckerBase.ts";

export default class ValueUpperLimitAlarmChecker extends AlarmCheckerBase {
	override check(measurement: Measurement, alarm: AlarmConfig, value: Value) {
		if (value.value !== null && (value.value as number) > alarm.limit) {
			this.trigger(measurement, alarm, value.time);
		} else {
			this.clear(this.getAlarmKey(measurement, alarm));
		}
	}
}
