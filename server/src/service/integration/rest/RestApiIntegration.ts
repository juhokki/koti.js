import type Value from "../../../model/Value.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import IntegrationBase from "../IntegrationBase.ts";
import type IntegrationConfig from "../IntegrationConfig.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import MeasurementType from "../../../constants/MeasurementType.ts";
import type DeviceTypeDefinition from "../DeviceTypeDefinition.ts";

export default class RestApiIntegration extends IntegrationBase {
	// Devices that post their values to the REST API, e.g. ruuvi-sensor and
	// rtl433-doorbell-relay.
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.RuuviTag,
				name: "Ruuvi tag",
				measurements: [
					{
						id: "temperature",
						name: "Temperature",
						type: MeasurementType.Number,
						unit: "°C",
						icon: "thermostat"
					},
					{
						id: "humidity",
						name: "Humidity",
						type: MeasurementType.Number,
						unit: "%",
						icon: "shower"
					},
					{
						id: "pressure",
						name: "Pressure",
						type: MeasurementType.Number,
						unit: "kPa",
						icon: "compress"
					},
					{
						id: "battery",
						name: "Battery",
						type: MeasurementType.Number,
						unit: "V",
						icon: "battery_5_bar"
					}
				]
			},
			{
				type: DeviceType.RuuviAir,
				name: "Ruuvi Air",
				measurements: [
					{
						id: "temperature",
						name: "Temperature",
						type: MeasurementType.Number,
						unit: "°C",
						icon: "thermostat"
					},
					{
						id: "humidity",
						name: "Humidity",
						type: MeasurementType.Number,
						unit: "%",
						icon: "shower"
					},
					{
						id: "pressure",
						name: "Pressure",
						type: MeasurementType.Number,
						unit: "kPa",
						icon: "compress"
					},
					{
						id: "pm25",
						name: "PM2.5",
						type: MeasurementType.Number,
						unit: "μg/m³",
						icon: "sensors"
					},
					{
						id: "co2",
						name: "CO₂",
						type: MeasurementType.Number,
						unit: "ppm",
						icon: "sensors"
					},
					{
						id: "voc",
						name: "VOC",
						type: MeasurementType.Number,
						unit: "",
						icon: "sensors"
					},
					{
						id: "nox",
						name: "NOx",
						type: MeasurementType.Number,
						unit: "",
						icon: "sensors"
					}
				]
			},
			{
				type: DeviceType.Doorbell,
				name: "Doorbell",
				measurements: [
					{
						id: "ring",
						name: "Rings",
						type: MeasurementType.Counter,
						unit: "",
						icon: "plus_one"
					}
				]
			},
			{
				type: DeviceType.SonoffRfBridge,
				name: "Sonoff RF Bridge",
				measurements: [
					{
						id: "sync",
						name: "Sync",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					},
					{
						id: "low",
						name: "Low",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					},
					{
						id: "high",
						name: "High",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					},
					{
						id: "code",
						name: "Code",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					},
					// Changes also when the same code is received again.
					{
						id: "received",
						name: "Received codes",
						type: MeasurementType.Counter,
						unit: "",
						icon: "plus_one"
					}
				]
			}
		];
	}

	options: IntegrationConfig;

	constructor(services: ServiceLocator, options: IntegrationConfig) {
		super(services);

		this.options = options;
	}

	async write(values: Value[]) {
		await this.services.getDataService().write(values);
	}
}
