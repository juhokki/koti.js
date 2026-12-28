import type { ActionTrigger } from "../../../../../shared/constants.ts";
import type ScriptContext from "../ScriptContext.ts";

export default interface ActionHandler {
	name: string;
	deviceId: string;
	measurementId: string;
	trigger: string;
	matches: (
		deviceId: string,
		measurementId: string,
		trigger: ActionTrigger
	) => boolean;
	execute: (context: ScriptContext) => void;
}
