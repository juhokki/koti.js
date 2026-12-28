import type { Device as SharedDevice } from "../../../shared/model.ts";
import Measurement from "./Measurement.ts";
import {
	DeviceOnlineStatus,
	type IntegrationType,
	type DeviceType
} from "../../../shared/constants.ts";

export default class Device implements SharedDevice {
	id: string;
	integration: IntegrationType;
	type: DeviceType;
	name: string;
	icon: string;
	measurements: Measurement[];
	onlineStatus: DeviceOnlineStatus = DeviceOnlineStatus.UNKNOWN;

	constructor(
		id: string,
		integration: IntegrationType,
		type: DeviceType,
		name: string,
		icon: string,
		measurements: Measurement[] = []
	) {
		this.id = id;
		this.integration = integration;
		this.type = type;
		this.name = name;
		this.icon = icon;
		this.measurements = measurements;
	}

	getOnlineStatus() {
		return this.onlineStatus;
	}

	setOnlineStatus(onlineStatus: DeviceOnlineStatus) {
		this.onlineStatus = onlineStatus;
	}
}
