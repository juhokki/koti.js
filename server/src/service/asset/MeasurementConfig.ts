import type Action from "../../model/Action.ts";
import type Alarm from "../../model/Alarm.ts";
import type Schedule from "../../model/Schedule.ts";

// Configurable parts of a measurement. The other properties come from the
// device type definition.
export default interface MeasurementConfig {
	id: string;
	// Defaults to the name in the definition.
	name?: string;
	// Only false is allowed: turns off control of a controllable measurement.
	controllable?: boolean;
	actions?: Action[];
	alarms?: Alarm[];
	schedules?: Schedule[];
}
