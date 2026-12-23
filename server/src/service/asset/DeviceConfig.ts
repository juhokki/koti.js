import type DeviceType from "../../constants/DeviceType.ts";
import type IntegrationType from "../../constants/IntegrationType.ts";
import type MeasurementConfig from "./MeasurementConfig.ts";

export default interface DeviceConfig {
	id: string;
	integration: IntegrationType;
	// One of the device types of the integration.
	type: DeviceType;
	name: string;
	icon: string;
	measurements: MeasurementConfig[];
}
