import { LibreLinkUpClient } from "@diakem/libre-link-up-api-client";
import IntegrationBase from "../IntegrationBase.ts";
import Value from "../../../model/Value.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import type LibreLinkUpIntegrationConfig from "./LibreLinkUpIntegrationConfig.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import logger from "../../../util/logger.ts";
import type IntegrationParameter from "../IntegrationParameter.ts";

export default class LibreLinkUpIntegration extends IntegrationBase {
	options: LibreLinkUpIntegrationConfig;
	client: ReturnType<typeof LibreLinkUpClient>;
	interval: NodeJS.Timeout | undefined;
	lastUpdated: string | undefined;

	constructor(
		services: ServiceLocator,
		options: LibreLinkUpIntegrationConfig
	) {
		super(services);

		this.options = options;
		this.client = LibreLinkUpClient({
			username: options.username,
			password: options.password
		});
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

		await this.update();
	}

	override stop() {
		if (this.interval) {
			clearInterval(this.interval);
		}

		return Promise.resolve();
	}

	async update() {
		const { current } = await this.client.read();
		const readingTime = current.date.getTime();
		const values = this.services
			.getAssetService()
			.getDevicesWithType(DeviceType.LibreLinkUpIntegration)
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
