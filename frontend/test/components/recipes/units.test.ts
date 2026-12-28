import { expect, test } from "vitest";
import { unitLabel } from "../../../src/components/recipes/units";
import i18next, { setLanguage } from "../../../src/i18n";
import { RecipeUnit } from "../../../../shared/constants";

test("Units follow the language and unknown ones are shown as they are", () => {
	expect(unitLabel("tablespoon", i18next.t)).toBe("rkl");

	setLanguage("en");
	expect(unitLabel("tablespoon", i18next.t)).toBe("tbsp");
	expect(unitLabel("percent", i18next.t, "2")).toBe("%");
	expect(unitLabel("mug", i18next.t)).toBe("mug");
	expect(unitLabel("", i18next.t)).toBe("");
});

test.each([
	{ amount: "1", label: "bottle" },
	{ amount: "", label: "bottle" },
	{ amount: "3", label: "bottles" },
	{ amount: "0,5", label: "bottles" },
	{ amount: "2-3", label: "bottles" }
])(
	"The unit has the right form for the amount $amount",
	({ amount, label }) => {
		setLanguage("en");
		expect(unitLabel("bottle", i18next.t, amount)).toBe(label);
	}
);

test.each(["fi", "en"] as const)(
	"Every unit has its own text in %s",
	(language) => {
		setLanguage(language);
		const labels = Object.values(RecipeUnit).map((unit) =>
			unitLabel(unit, i18next.t, "2")
		);

		expect(new Set(labels).size).toBe(labels.length);
		expect(labels.filter((label) => label.includes("recipes."))).toEqual(
			[]
		);
	}
);
