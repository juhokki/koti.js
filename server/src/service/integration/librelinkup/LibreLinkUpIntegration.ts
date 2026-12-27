import IntegrationBase from "../IntegrationBase.ts";
import Value from "../../../model/Value.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import IntegrationType from "../../../constants/IntegrationType.ts";
import type LibreLinkUpIntegrationConfig from "./LibreLinkUpIntegrationConfig.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import logger from "../../../util/logger.ts";
import type IntegrationParameter from "../IntegrationParameter.ts";
import LibreLinkUpClient from "./LibreLinkUpClient.ts";
import MeasurementType from "../../../constants/MeasurementType.ts";
import type DeviceTypeDefinition from "../DeviceTypeDefinition.ts";

export default class LibreLinkUpIntegration extends IntegrationBase {
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.LibreLinkUp,
				name: "LibreLinkUp",
				measurements: [
					{
						id: "value",
						name: "Value",
						type: MeasurementType.Number,
						unit: "",
						icon: "sensors"
					},
					{
						id: "isHigh",
						name: "Is high",
						type: MeasurementType.Boolean,
						unit: "",
						icon: "sensors"
					},
					{
						id: "isLow",
						name: "Is low",
						type: MeasurementType.Boolean,
						unit: "",
						icon: "sensors"
					},
					{
						id: "trend",
						name: "Trend",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					},
					{
						id: "date",
						name: "Date",
						type: MeasurementType.String,
						unit: "",
						icon: "sensors"
					}
				]
			}
		];
	}

	options: LibreLinkUpIntegrationConfig;
	client: LibreLinkUpClient;
	interval: NodeJS.Timeout | undefined;
	lastUpdated: string | undefined;

	constructor(
		services: ServiceLocator,
		options: LibreLinkUpIntegrationConfig
	) {
		super(services);

		this.options = options;
		this.client = new LibreLinkUpClient(options.username, options.password);
	}

	override getParameters(): IntegrationParameter[] {
		return [
			{ name: "Last updated", value: this.lastUpdated ?? "Never" },
			{
				name: "Update interval (minutes)",
				value: this.options.updateInterval / 60_000
			}
		];
	}

	override async start() {
		this.interval = setInterval(() => {
			this.update().catch((error: unknown) => {
				logger.error(
					error,
					"Failed to fetch LibreLinkUp glucose data."
				);
			});
		}, this.options.updateInterval);

		try {
			await this.update();
		} catch (error) {
			logger.error(error, "Failed to fetch LibreLinkUp glucose data.");
		}
	}

	override stop() {
		if (this.interval) {
			clearInterval(this.interval);
		}

		return Promise.resolve();
	}

	async update() {
		const current = await this.client.readCurrent();
		const readingTime = current.date.getTime();
		const values = this.services
			.getAssetService()
			.getDevicesWithIntegration(IntegrationType.LibreLinkUpIntegration)
			.flatMap(({ id: deviceId }) => [
				new Value(deviceId, "value", current.value, readingTime),
				new Value(deviceId, "isHigh", current.isHigh, readingTime),
				new Value(deviceId, "isLow", current.isLow, readingTime),
				new Value(deviceId, "trend", current.trend, readingTime),
				new Value(
					deviceId,
					"date",
					current.date.toISOString(),
					readingTime
				)
			]);

		await this.services.getDataService().write(values);
		this.lastUpdated = new Date().toISOString();
	}
}
