import type { ShoppingList as SharedShoppingList } from "../../../shared/model.ts";
import type ShoppingListItem from "./ShoppingListItem.ts";

export default class ShoppingList implements SharedShoppingList {
	update: string;
	items: ShoppingListItem[];

	constructor(update: string, items: ShoppingListItem[]) {
		this.update = update;
		this.items = items;
	}
}
