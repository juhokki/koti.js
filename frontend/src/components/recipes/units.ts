import type { TFunction } from "i18next";
import { isRecipeUnit } from "../../../../shared/constants";

// The unit in the language of the UI, in the form the amount needs. Other
// units are shown as they are.
export function unitLabel(unit: string, t: TFunction, amount = "1"): string {
	// Plural for amounts that are not a single number, e.g. "2-3".
	const count = Number(amount.trim().replace(",", ".") || "1");

	return isRecipeUnit(unit)
		? t(`recipes.units.${unit}`, { count: Number.isNaN(count) ? 2 : count })
		: unit;
}
