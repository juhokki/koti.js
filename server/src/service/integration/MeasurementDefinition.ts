import type { MeasurementType } from "../../../../shared/constants.ts";

// A measurement a device type can have. Everything but the name is fixed by
// the integration.
export default interface MeasurementDefinition {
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
