import type { RecipeIngredient as SharedRecipeIngredient } from "../../../shared/model.ts";

export default class RecipeIngredient implements SharedRecipeIngredient {
	amount: string;
	unit: string;
	name: string;

	constructor(amount: string, unit: string, name: string) {
		this.amount = amount;
		this.unit = unit;
		this.name = name;
	}
}
