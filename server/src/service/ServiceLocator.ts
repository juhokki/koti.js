import type ActionService from "./action/ActionService.ts";
import type AlarmService from "./alarm/AlarmService.ts";
import type AssetService from "./asset/AssetService.ts";
import type DataService from "./data/DataService.ts";
import type IntegrationService from "./integration/IntegrationService.ts";
import type PushApiService from "./pushapi/PushApiService.ts";
import type RecipeService from "./recipe/RecipeService.ts";
import type ServiceBase from "./ServiceBase.ts";
import type ShoppingListService from "./shoppinglist/ShoppingListService.ts";
import type SystemService from "./system/SystemService.ts";
import type UserService from "./user/UserService.ts";

export default class ServiceLocator {
	services: Map<string, ServiceBase>;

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
}
