import type { IntegrationType } from "../../../shared/constants";
import type { DeviceTypeDefinition } from "../../../shared/model";

export interface IntegrationDeviceTypes {
	integration: IntegrationType;
	deviceTypes: DeviceTypeDefinition[];
}
