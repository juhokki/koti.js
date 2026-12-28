import type { ShoppingListItem as SharedShoppingListItem } from "../../../shared/model.ts";

export default class ShoppingListItem implements SharedShoppingListItem {
	id: string;
	text: string;
	crossed: boolean;

	constructor(id: string, text: string, crossed: boolean) {
		this.id = id;
		this.text = text;
		this.crossed = crossed;
	}
}
