import type DeviceType from "../../constants/DeviceType.ts";
import type MeasurementDefinition from "./MeasurementDefinition.ts";

export default interface DeviceTypeDefinition {
	type: DeviceType;
	name: string;
	measurements: MeasurementDefinition[];
}
