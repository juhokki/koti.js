import type Value from "../../model/Value.ts";
import { readConfigFile } from "../../util/FileUtil.ts";
import ServiceBase from "../ServiceBase.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type IntegrationBase from "./IntegrationBase.ts";
import type IntegrationConfig from "./IntegrationConfig.ts";
import type IntegrationParameter from "./IntegrationParameter.ts";
import type IntegrationServiceSettings from "./IntegrationServiceSettings.ts";
import ElectricityPriceIntegration from "./electricityprice/ElectricityPriceIntegration.ts";
import type ElectricityPriceIntegrationConfig from "./electricityprice/ElectricityPriceIntegrationConfig.ts";
import LibreLinkUpIntegration from "./librelinkup/LibreLinkUpIntegration.ts";
import type LibreLinkUpIntegrationConfig from "./librelinkup/LibreLinkUpIntegrationConfig.ts";
import MatterIntegration from "./matter/MatterIntegration.ts";
import type MatterIntegrationConfig from "./matter/MatterIntegrationConfig.ts";
import OpenWeatherIntegration from "./openweather/OpenWeatherIntegration.ts";
import type OpenWeatherIntegrationConfig from "./openweather/OpenWeatherIntegrationConfig.ts";
import RestApiIntegration from "./rest/RestApiIntegration.ts";
import ShellyIntegration from "./shelly/ShellyIntegration.ts";
import ToshibaAcIntegration from "./toshiba/ToshibaAcIntegration.ts";
import type ToshibaAcIntegrationConfig from "./toshiba/ToshibaAcIntegrationConfig.ts";
import logger from "../../util/logger.ts";
import type ServiceParameter from "../ServiceParameter.ts";
import type { IntegrationType } from "../../../../shared/constants.ts";
import type { DeviceTypeDefinition } from "../../../../shared/model.ts";

// Integrations by name, for asking their device types also when they are not
// enabled.
const integrationClasses: Record<
	IntegrationType,
	{ getDeviceTypes(): DeviceTypeDefinition[] }
> = {
	MatterIntegration,
	ShellyIntegration,
	ToshibaAcIntegration,
	RestApiIntegration,
	ElectricityPriceIntegration,
	OpenWeatherIntegration,
	LibreLinkUpIntegration
};

export default class IntegrationService extends ServiceBase {
	options: IntegrationServiceSettings;
	integrations: Map<string, IntegrationBase>;
	// Error messages of integrations that failed to start, by name.
	failures = new Map<string, string>();

	constructor(services: ServiceLocator, options: IntegrationServiceSettings) {
		super(services);

		this.options = options;
		this.integrations = this.createIntegrations();
	}

	override getParameters(): ServiceParameter[] {
		return [
			{
				name: "Enabled integrations count",
				value: this.integrations.size
			}
		];
	}

	// An integration that fails to start does not stop the others or Koti.
	// The failure is logged and shown with the integration.
	override async start() {
		this.failures.clear();

		for (const [name, integration] of this.integrations) {
			logger.info(`Starting integration ${name}.`);

			try {
				await integration.start();
			} catch (e) {
				logger.error(e, `Failed to start integration ${name}.`);
				this.failures.set(
					name,
					e instanceof Error ? e.message : String(e)
				);
			}
		}
	}

	override async stop() {
		for (const integration of this.integrations.values()) {
			logger.info(
				`Stopping integration ${integration.constructor.name}.`
			);
			await integration.stop();
		}
	}

	// Device types of the integration and their possible measurements.
	static getDeviceTypes(
		integration: IntegrationType
	): DeviceTypeDefinition[] {
		return integrationClasses[integration].getDeviceTypes();
	}

	createIntegrations(): Map<string, IntegrationBase> {
		const integrations = new Map<string, IntegrationBase>();

		this.getEnabledIntegrationConfigs().forEach((config) => {
			switch (config.name) {
				case RestApiIntegration.name:
					integrations.set(
						RestApiIntegration.name,
						new RestApiIntegration(this.services, config)
					);
					break;
				case OpenWeatherIntegration.name:
					integrations.set(
						OpenWeatherIntegration.name,
						new OpenWeatherIntegration(
							this.services,
							config as OpenWeatherIntegrationConfig
						)
					);
					break;
				case ShellyIntegration.name:
					integrations.set(
						ShellyIntegration.name,
						new ShellyIntegration(this.services, config)
					);
					break;
				case ToshibaAcIntegration.name:
					integrations.set(
						ToshibaAcIntegration.name,
						new ToshibaAcIntegration(
							this.services,
							config as ToshibaAcIntegrationConfig
						)
					);
					break;
				case MatterIntegration.name:
					integrations.set(
						MatterIntegration.name,
						new MatterIntegration(
							this.services,
							config as MatterIntegrationConfig
						)
					);
					break;
				case ElectricityPriceIntegration.name:
					integrations.set(
						ElectricityPriceIntegration.name,
						new ElectricityPriceIntegration(
							this.services,
							config as ElectricityPriceIntegrationConfig
						)
					);
					break;
				case LibreLinkUpIntegration.name:
					integrations.set(
						LibreLinkUpIntegration.name,
						new LibreLinkUpIntegration(
							this.services,
							config as LibreLinkUpIntegrationConfig
						)
					);
					break;
				default:
					throw new Error(
						`Implementation for integration ${config.name} not found`
					);
			}
		});

		return integrations;
	}

	getEnabledIntegrationConfigs() {
		const config = readConfigFile<IntegrationConfig[]>(this.options.file);

		return config.filter((integrationConfig) => integrationConfig.enabled);
	}

	getEnabledIntegrations(): string[] {
		return Array.from(this.integrations.keys());
	}

	// Names of integrations that failed to start.
	getFailedIntegrations(): string[] {
		return Array.from(this.failures.keys());
	}

	getIntegrationParameters(name: string): IntegrationParameter[] {
		const integration = this.get(name);
		const failure = this.failures.get(name);

		return [
			{
				name: "Status",
				value:
					failure === undefined
						? "Running"
						: `Failed to start: ${failure}`
			},
			...integration.getParameters()
		];
	}

	// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
	get<T extends IntegrationBase>(name: string): T {
		const integration = this.integrations.get(name);

		if (!integration) {
			throw new Error(`Missing integration "${name}"`);
		}

		return integration as T;
	}

	onValueControlled(
		deviceId: string,
		measurementId: string,
		value: Value
	): Promise<void> {
		const measurement = this.services
			.getAssetService()
			.getMeasurement(deviceId, measurementId);

		if (measurement.controllable) {
			const device = this.services.getAssetService().getDevice(deviceId);
			const integration = this.get(device.integration);

			return integration.control(deviceId, measurementId, value);
		} else {
			return Promise.reject(
				new Error(
					`Measurement ${deviceId} ${measurementId} is not controllable`
				)
			);
		}
	}
}
