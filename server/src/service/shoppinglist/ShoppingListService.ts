import { randomUUID } from "crypto";
import ServiceBase from "../ServiceBase.ts";
import * as Messages from "../../constants/Messages.ts";
import ShoppingList from "../../model/ShoppingList.ts";
import ServiceLocator from "../ServiceLocator.ts";
import type { ShoppingList as SharedShoppingList } from "../../../../shared/model.ts";
import type ShoppingListServiceSettings from "./ShoppingListServiceSettings.ts";
import ShoppingListItem from "../../model/ShoppingListItem.ts";
import type ShoppingListConfig from "./ShoppingListConfig.ts";
import { readConfigFile, writeConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/log/logger.ts";
import type { Parameter } from "../../../../shared/api.ts";

export default class ShoppingListService extends ServiceBase {
	options: ShoppingListServiceSettings;
	shoppingList: ShoppingList;
	shoppingListUpdateTimeoutId: NodeJS.Timeout | null;
	hasUpdates = false;

	constructor(
		services: ServiceLocator,
		options: ShoppingListServiceSettings
	) {
		super(services);

		this.options = options;
		this.shoppingList = this.readShoppingListFromFile();
		this.shoppingListUpdateTimeoutId = null;
	}

	override getParameters(): Parameter[] {
		const updateTime = Number(this.shoppingList.update);
		const lastUpdated =
			Number.isSafeInteger(updateTime) &&
			updateTime >= Date.UTC(2000, 0, 1)
				? new Date(updateTime).toISOString()
				: "Unknown";

		return [
			{ name: "Items count", value: this.shoppingList.items.length },
			{ name: "Last updated", value: lastUpdated }
		];
	}

	override stop() {
		if (this.shoppingListUpdateTimeoutId) {
			clearTimeout(this.shoppingListUpdateTimeoutId);
		}

		this.writeShoppingListToFile();

		return Promise.resolve();
	}

	readShoppingListFromFile(): ShoppingList {
		const config = readConfigFile<ShoppingListConfig>(this.options.file);
		const shoppingList = new ShoppingList(
			config.update,
			config.items.map(
				(item) => new ShoppingListItem(item.id, item.text, item.crossed)
			)
		);

		return shoppingList;
	}

	getShoppingList(): ShoppingList {
		return this.shoppingList;
	}

	setShoppingList(shoppingList: SharedShoppingList) {
		const updateKey = this.shoppingList.update;

		if (!this.isValidShoppingList(shoppingList)) {
			logger.warn("Rejected update, invalid shopping list.");
			throw new Error("Invalid shopping list");
		}

		if (shoppingList.update === updateKey) {
			this.shoppingList = new ShoppingList(
				this.generateUpdateKey(),
				shoppingList.items.map(
					(item) =>
						new ShoppingListItem(item.id, item.text, item.crossed)
				)
			);
			this.hasUpdates = true;
			this.queueUpdate();
		} else {
			logger.warn(
				{ expected: updateKey, received: shoppingList.update },
				"Rejected update, stale update key."
			);
			throw new Error("Invalid update key");
		}

		this.emit(Messages.SHOPPINGLIST, this.shoppingList);
	}

	addItems(texts: string[]) {
		const items = texts.map(
			(text) => new ShoppingListItem(randomUUID(), text, false)
		);

		this.shoppingList = new ShoppingList(this.generateUpdateKey(), [
			...this.shoppingList.items,
			...items
		]);
		this.hasUpdates = true;
		this.queueUpdate();

		this.emit(Messages.SHOPPINGLIST, this.shoppingList);
	}

	queueUpdate() {
		if (this.shoppingListUpdateTimeoutId) {
			clearTimeout(this.shoppingListUpdateTimeoutId);
		}

		this.shoppingListUpdateTimeoutId = setTimeout(() => {
			this.writeShoppingListToFile();
		}, 60000);
	}

	writeShoppingListToFile() {
		if (!this.hasUpdates) {
			return;
		}

		try {
			const shoppingList = this.getShoppingList();
			const data = JSON.stringify(shoppingList, null, "\t");

			writeConfigFile(this.options.file, data);
			this.hasUpdates = false;

			logger.debug("Wrote shopping list to file.");
		} catch (e) {
			logger.error(e, "Failed to synchronize shoppinglist");
		}
	}

	isValidShoppingList(
		shoppingList: unknown
	): shoppingList is SharedShoppingList {
		if (typeof shoppingList !== "object" || shoppingList === null) {
			return false;
		}

		const { update, items } = shoppingList as Record<string, unknown>;

		return (
			typeof update === "string" &&
			Array.isArray(items) &&
			items.every((item: unknown) => {
				if (typeof item !== "object" || item === null) {
					return false;
				}

				const { id, text, crossed } = item as Record<string, unknown>;

				return (
					typeof id === "string" &&
					typeof text === "string" &&
					typeof crossed === "boolean"
				);
			})
		);
	}

	generateUpdateKey(): string {
		// The key is a timestamp, but must differ from the previous key even
		// when updates happen within the same millisecond.
		const previous = Number(this.shoppingList.update);
		const now = Date.now();

		return String(
			Number.isSafeInteger(previous) && previous >= now
				? previous + 1
				: now
		);
	}
}
