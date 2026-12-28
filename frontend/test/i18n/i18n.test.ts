import { afterEach, expect, test, vi } from "vitest";
import i18next, { getInitialLanguage, setLanguage } from "../../src/i18n";
import en from "../../src/i18n/en.json";
import fi from "../../src/i18n/fi.json";

interface Texts {
	[key: string]: string | Texts;
}

function flatten(texts: Texts, prefix = ""): [string, string][] {
	return Object.entries(texts).flatMap(([key, value]) =>
		typeof value === "string"
			? [[prefix + key, value] as [string, string]]
			: flatten(value, `${prefix}${key}.`)
	);
}

const getVariables = (text: string) => (text.match(/{{.*?}}/g) ?? []).sort();

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

test("Both languages have the same texts with the same values", () => {
	const finnish = flatten(fi);
	const english = new Map(flatten(en));

	expect([...english.keys()]).toEqual(finnish.map(([key]) => key));
	for (const [key, text] of finnish) {
		const translated = english.get(key) ?? "";
		expect(text.trim(), key).not.toBe("");
		expect(translated.trim(), key).not.toBe("");
		expect(getVariables(translated), key).toEqual(getVariables(text));
	}
});

test.each([
	{ stored: "fi", browser: ["en-US"], expected: "fi" },
	{ stored: "en", browser: ["fi-FI"], expected: "en" },
	{ stored: null, browser: ["fi-FI", "en"], expected: "fi" },
	{ stored: null, browser: ["sv", "fi", "en"], expected: "fi" },
	{ stored: null, browser: ["en-GB", "fi"], expected: "en" },
	{ stored: "xx", browser: ["sv-SE"], expected: "en" }
])(
	"The first language is $expected when $stored is stored and the browser has $browser",
	({ stored, browser, expected }) => {
		if (stored) {
			localStorage.setItem("locale", stored);
		}
		vi.spyOn(navigator, "languages", "get").mockReturnValue(browser);

		expect(getInitialLanguage()).toBe(expected);
	}
);

test("Changing the language is remembered and set to the document", () => {
	setLanguage("en");

	expect(i18next.t("alarms.title")).toBe("Alarms");
	expect(document.documentElement.lang).toBe("en");
	expect(getInitialLanguage()).toBe("en");

	setLanguage("fi");
	expect(i18next.t("alarms.title")).toBe("Hälytykset");
	expect(document.documentElement.lang).toBe("fi");
});
