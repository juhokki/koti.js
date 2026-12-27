import shellies from "shellies";
import type {
	Device as ShellyDevice,
	ShellyButton1V2,
	ShellyPlugS
} from "shellies";
import IntegrationBase from "../IntegrationBase.ts";
import Value from "../../../model/Value.ts";
import type IntegrationConfig from "../IntegrationConfig.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import ShellyButton2Handler from "./devices/ShellyButton2Handler.ts";
import ShellyPlugSHandler from "./devices/ShellyPlugSHandler.ts";
import type ShellyDeviceHandler from "./devices/ShellyDeviceHandler.ts";
import logger from "../../../util/logger.ts";
import type IntegrationParameter from "../IntegrationParameter.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import MeasurementType from "../../../constants/MeasurementType.ts";
import type DeviceTypeDefinition from "../DeviceTypeDefinition.ts";
import {
	BATTERY,
	INPUT_EVENT_COUNTER_0
} from "./devices/ShellyButton2Handler.ts";
import { POWER_0, RELAY_0 } from "./devices/ShellyPlugSHandler.ts";

const shellyClient = shellies;

export default class ShellyIntegration extends IntegrationBase {
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.ShellyPlugS,
				name: "Shelly Plug S",
				measurements: [
					{
						id: RELAY_0,
						name: "State",
						type: MeasurementType.Boolean,
						unit: "",
						icon: "power_settings_new",
						controllable: true
					},
					{
						id: POWER_0,
						name: "Power",
						type: MeasurementType.Number,
						unit: "W",
						icon: "bolt"
					}
				]
			},
			{
				type: DeviceType.ShellyButton2,
				name: "Shelly Button 2",
				measurements: [
					{
						id: INPUT_EVENT_COUNTER_0,
						name: "Counter",
						type: MeasurementType.Number,
						unit: "",
						icon: "fingerprint"
					},
					{
						id: BATTERY,
						name: "Battery",
						type: MeasurementType.Number,
						unit: "%",
						icon: "battery_5_bar"
					}
				]
			}
		];
	}

	options: IntegrationConfig;
	deviceHandlers: Map<string, ShellyDeviceHandler>;

	constructor(services: ServiceLocator, options: IntegrationConfig) {
		super(services);

		this.options = options;
		this.deviceHandlers = new Map();
	}

	override getParameters(): IntegrationParameter[] {
		return [
			{
				name: "Discovered devices count",
				value: this.deviceHandlers.size
			}
		];
	}

	onDiscover = (shellyDevice: ShellyDevice) => {
		this.onDeviceDiscovered(shellyDevice);
	};

	override start() {
		shellyClient.on("discover", this.onDiscover);

		return shellyClient.start();
	}

	// The Shelly client is shared by the whole process. Leave it as it was
	// before start, so that a restarted integration discovers the devices
	// again.
	override stop() {
		shellyClient.stop();
		shellyClient.removeListener("discover", this.onDiscover);
		shellyClient.removeAllDevices();
		this.deviceHandlers.clear();

		return Promise.resolve();
	}

	onDeviceDiscovered(shellyDevice: ShellyDevice) {
		let configuredType: string;
		try {
			configuredType = this.services
				.getAssetService()
				.getDevice(shellyDevice.id).type;
		} catch (error) {
			logger.warn(
				`Discovered Shelly device with id ${shellyDevice.id} is not configured. Ignoring.`
			);
			return;
		}

		if (configuredType !== shellyDevice.type) {
			logger.warn(
				`Discovered Shelly device with id ${shellyDevice.id} has type ${shellyDevice.type}, but it is configured as ${configuredType}.`
			);
		}

		logger.info(
			`Discovered Shelly device with id ${shellyDevice.id} and type ${shellyDevice.type}.`
		);

		switch (shellyDevice.type) {
			case DeviceType.ShellyButton2: {
				this.deviceHandlers.set(
					shellyDevice.id,
					new ShellyButton2Handler(
						this.services,
						shellyDevice as ShellyButton1V2
					)
				);
				break;
			}
			case DeviceType.ShellyPlugS: {
				this.deviceHandlers.set(
					shellyDevice.id,
					new ShellyPlugSHandler(
						this.services,
						shellyDevice as ShellyPlugS
					)
				);
				break;
			}
			default:
				throw new Error(
					`No handler implemented for Shelly device type ${shellyDevice.type}`
				);
		}
	}

	override control(
		deviceId: string,
		measurementId: string,
		value: Value
	): Promise<void> {
		const handler = this.deviceHandlers.get(deviceId);

		if (!handler) {
			throw new Error(`Shelly device ${deviceId} not discovered`);
		}

		if (typeof handler.control === "function") {
			return handler.control(measurementId, value);
		} else {
			throw new Error(
				`Shelly device ${deviceId} handler does implement control.`
			);
		}
	}
}
