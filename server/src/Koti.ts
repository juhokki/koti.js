import path from "path";
import logger from "./util/log/logger.ts";
import ServiceLocator from "./service/ServiceLocator.ts";
import AssetService from "./service/asset/AssetService.ts";
import ShoppingListService from "./service/shoppinglist/ShoppingListService.ts";
import RecipeService from "./service/recipe/RecipeService.ts";
import UserService from "./service/user/UserService.ts";
import DataService from "./service/data/DataService.ts";
import ActionService from "./service/action/ActionService.ts";
import IntegrationService from "./service/integration/IntegrationService.ts";
import AlarmService from "./service/alarm/AlarmService.ts";
import SystemService from "./service/system/SystemService.ts";
import PushApiService from "./service/pushapi/PushApiService.ts";
import SchedulerService from "./service/scheduler/SchedulerService.ts";
import AnalyticsService from "./service/analytics/AnalyticsService.ts";
import LogService from "./service/log/LogService.ts";
import MetricService from "./service/metric/MetricService.ts";
import HttpService from "./service/http/HttpService.ts";
import type ServicesConfig from "./service/ServicesConfig.ts";
import { readConfigFile } from "./util/FileUtil.ts";

const SERVICES_CONFIG_FILE_NAME = "services.json";

export default class Koti {
	running = false;
	services: ServiceLocator;

	constructor(configDir: string, onRestart?: () => void) {
		const configPath = path.join(configDir, SERVICES_CONFIG_FILE_NAME);
		const config = readConfigFile<ServicesConfig>(configPath);

		this.services = this.buildServices(config);
		this.services.restartHandler = onRestart ?? null;
	}

	buildServices(config: ServicesConfig): ServiceLocator {
		const services = new ServiceLocator();

		services.set(LogService.name, new LogService(services));
		services.set(
			AssetService.name,
			new AssetService(services, config.AssetService)
		);
		services.set(
			DataService.name,
			new DataService(services, config.DataService)
		);
		services.set(
			ShoppingListService.name,
			new ShoppingListService(services, config.ShoppingListService)
		);
		services.set(
			RecipeService.name,
			new RecipeService(services, config.RecipeService)
		);
		services.set(
			UserService.name,
			new UserService(services, config.UserService)
		);
		services.set(
			AlarmService.name,
			new AlarmService(services, config.AlarmService)
		);
		// Actions start before integrations, so that no value changes are
		// missed. The actions run only after all services have started, so
		// that they can control devices and send notifications.
		services.set(
			ActionService.name,
			new ActionService(services, config.ActionService)
		);
		services.set(
			IntegrationService.name,
			new IntegrationService(services, config.IntegrationService)
		);
		services.set(
			SystemService.name,
			new SystemService(services, config.SystemService)
		);
		services.set(
			PushApiService.name,
			new PushApiService(services, config.PushApiService)
		);
		services.set(
			SchedulerService.name,
			new SchedulerService(services, config.SchedulerService)
		);
		services.set(
			HttpService.name,
			new HttpService(services, config.HttpService)
		);
		// Stops before the HTTP server, which waits for open answers of the AI.
		services.set(
			AnalyticsService.name,
			new AnalyticsService(services, config.AnalyticsService)
		);
		// Reads the other services, so it starts last and stops first.
		services.set(MetricService.name, new MetricService(services));

		return services;
	}

	async start(): Promise<void> {
		logger.info("Koti starting...");

		this.running = true;

		try {
			await this.startServices();
			logger.info("Koti started and ready.");
		} catch (e) {
			logger.error(e, "Failed to start Koti.");
			throw e;
		}
	}

	async startServices(): Promise<void> {
		logger.info("Starting services...");

		for (const service of this.services.values()) {
			try {
				logger.info(`Starting service ${service.constructor.name}.`);
				await service.start();
			} catch (e) {
				logger.error(
					e,
					`Failed to start service ${service.constructor.name}.`
				);
				throw e;
			}
		}

		for (const service of this.services.values()) {
			service.afterStart();
		}

		logger.info("All services started.");
	}

	async stop(): Promise<void> {
		if (this.running) {
			logger.info("Stopping Koti...");

			this.running = false;
			await this.stopServices();

			logger.info("Koti stopped.");
		}
	}

	async stopServices(): Promise<void> {
		logger.info("Stopping services...");

		// Stop in reverse start order, so that services are stopped before
		// the services they depend on (e.g. integrations before database).
		for (const service of Array.from(this.services.values()).reverse()) {
			try {
				logger.info(`Stopping service ${service.constructor.name}.`);
				await service.stop();
			} catch (e) {
				logger.error(
					e,
					`Failed to stop service ${service.constructor.name}.`
				);
			}
		}

		logger.info("All services stopped.");
	}
}
