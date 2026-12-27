import fetch from "node-fetch";
import IntegrationBase from "../IntegrationBase.ts";
import Value from "../../../model/Value.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import IntegrationType from "../../../constants/IntegrationType.ts";
import type OpenWeatherIntegrationSettings from "./OpenWeatherIntegrationConfig.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import logger from "../../../util/logger.ts";
import type IntegrationParameter from "../IntegrationParameter.ts";
import MeasurementType from "../../../constants/MeasurementType.ts";
import type DeviceTypeDefinition from "../DeviceTypeDefinition.ts";

export interface OpenWeatherMainResponse {
	temp: number;
	feels_like: number;
	humidity: number;
	pressure: number;
}

export interface OpenWeatherResponse {
	main: OpenWeatherMainResponse;
}

export default class OpenWeatherIntegration extends IntegrationBase {
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.OpenWeather,
				name: "Weather",
				measurements: [
					{
						id: "temperature",
						name: "Temperature",
						type: MeasurementType.Number,
						unit: "°C",
						icon: "thermostat"
					},
					{
						id: "temperature_feels_like",
						name: "Feels like",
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
					}
				]
			}
		];
	}

	options: OpenWeatherIntegrationSettings;
	interval: NodeJS.Timeout | undefined;
	lastUpdated: string | undefined;

	constructor(
		services: ServiceLocator,
		options: OpenWeatherIntegrationSettings
	) {
		super(services);

		this.options = options;
	}

	override getParameters(): IntegrationParameter[] {
		return [
			{ name: "Location", value: this.options.location },
			{ name: "Last updated", value: this.lastUpdated ?? "Never" },
			{
				name: "Update interval (minutes)",
				value: this.options.updateInterval / 60_000
			}
		];
	}

	override async start() {
		this.interval = setInterval(() => {
			this.update().catch((e: unknown) => {
				logger.error(e, "Failed to fetch weather data.");
			});
		}, this.options.updateInterval);

		try {
			await this.update();
		} catch (e) {
			logger.error(e, "Failed to fetch weather data.");
		}
	}

	override stop() {
		if (this.interval) {
			clearInterval(this.interval);
		}

		return Promise.resolve();
	}

	async update() {
		const url = `https://api.openweathermap.org/data/2.5/weather?q=${this.options.location}&units=metric&appid=${this.options.apiKey}`;
		const options = {
			method: "GET"
		};

		const response = await fetch(url, options);
		const data = (await response.json()) as OpenWeatherResponse;
		const values = this.services
			.getAssetService()
			.getDevicesWithIntegration(IntegrationType.OpenWeatherIntegration)
			.flatMap(({ id: deviceId }) => [
				new Value(deviceId, "temperature", data.main.temp),
				new Value(
					deviceId,
					"temperature_feels_like",
					data.main.feels_like
				),
				new Value(deviceId, "humidity", data.main.humidity),
				new Value(
					deviceId,
					"pressure",
					Number((data.main.pressure * 0.1).toFixed(2))
				)
			]);

		await this.services.getDataService().write(values);
		this.lastUpdated = new Date().toISOString();
	}
}
