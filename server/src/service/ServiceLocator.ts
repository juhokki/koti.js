import type ActionService from "./action/ActionService.ts";
import type AlarmService from "./alarm/AlarmService.ts";
import type AnalyticsService from "./analytics/AnalyticsService.ts";
import type AssetService from "./asset/AssetService.ts";
import type DataService from "./data/DataService.ts";
import type HttpService from "./http/HttpService.ts";
import type IntegrationService from "./integration/IntegrationService.ts";
import type LogService from "./log/LogService.ts";
import type MetricService from "./metric/MetricService.ts";
import type PushApiService from "./pushapi/PushApiService.ts";
import type RecipeService from "./recipe/RecipeService.ts";
import type ServiceBase from "./ServiceBase.ts";
import type ShoppingListService from "./shoppinglist/ShoppingListService.ts";
import type SystemService from "./system/SystemService.ts";
import type UserService from "./user/UserService.ts";

export default class ServiceLocator {
	services: Map<string, ServiceBase>;
	// Called to restart Koti, e.g. after its configuration has been saved.
	restartHandler: (() => void) | null = null;
	restartRequested = false;

	constructor(services?: Map<string, ServiceBase>) {
		services ??= new Map<string, ServiceBase>();

		this.services = services;
	}

	set(name: string, service: ServiceBase): void {
		this.services.set(name, service);
	}

	get(name: string): ServiceBase {
		const service: ServiceBase | undefined = this.services.get(name);

		if (!service) {
			throw new Error(`Service ${name} not found`);
		}

		return service;
	}

	/** Returns a service with its concrete type, registered under its class name. */
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
	private getAs<T extends ServiceBase>(name: string): T {
		return this.get(name) as T;
	}

	values(): MapIterator<ServiceBase> {
		return this.services.values();
	}

	// Restarts all services once the current event has been handled, so that
	// e.g. an HTTP response is sent first. Later requests are ignored.
	requestRestart(): void {
		if (this.restartRequested) {
			return;
		}

		this.restartRequested = true;

		const handler = this.restartHandler;

		if (handler) {
			setImmediate(handler);
		}
	}

	getNames(): string[] {
		return Array.from(this.services.keys());
	}

	getAssetService(): AssetService {
		return this.getAs<AssetService>("AssetService");
	}

	getIntegrationService(): IntegrationService {
		return this.getAs<IntegrationService>("IntegrationService");
	}

	getDataService(): DataService {
		return this.getAs<DataService>("DataService");
	}

	getPushApiService(): PushApiService {
		return this.getAs<PushApiService>("PushApiService");
	}

	getActionService(): ActionService {
		return this.getAs<ActionService>("ActionService");
	}

	getAlarmService(): AlarmService {
		return this.getAs<AlarmService>("AlarmService");
	}

	getUserService(): UserService {
		return this.getAs<UserService>("UserService");
	}

	getShoppingListService(): ShoppingListService {
		return this.getAs<ShoppingListService>("ShoppingListService");
	}

	getRecipeService(): RecipeService {
		return this.getAs<RecipeService>("RecipeService");
	}

	getSystemService(): SystemService {
		return this.getAs<SystemService>("SystemService");
	}

	getHttpService(): HttpService {
		return this.getAs<HttpService>("HttpService");
	}

	getAnalyticsService(): AnalyticsService {
		return this.getAs<AnalyticsService>("AnalyticsService");
	}

	getLogService(): LogService {
		return this.getAs<LogService>("LogService");
	}

	getMetricService(): MetricService {
		return this.getAs<MetricService>("MetricService");
	}
}
