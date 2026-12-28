import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { isLocale, Locale } from "../../../shared/constants";
import en from "./en.json";
import fi from "./fi.json";

const STORAGE_KEY = "locale";

// The language before the user is known: the last used one in this browser,
// or Finnish if the browser prefers it to English.
export function getInitialLanguage(): Locale {
	const stored = localStorage.getItem(STORAGE_KEY);

	if (isLocale(stored)) {
		return stored;
	}

	return (
		navigator.languages
			.map((language) => language.slice(0, 2).toLowerCase())
			.find(isLocale) ?? Locale.English
	);
}

// Changes the language of the UI and remembers it for the login page.
export function setLanguage(locale: Locale) {
	localStorage.setItem(STORAGE_KEY, locale);
	document.documentElement.lang = locale;
	i18next.changeLanguage(locale).catch(console.log);
}

// Locale for dates: a 24-hour clock and the day before the month in both
// languages.
export function getDateLocale(language: string) {
	return language === Locale.Finnish ? "fi-FI" : "en-GB";
}

const initialLanguage = getInitialLanguage();
document.documentElement.lang = initialLanguage;

i18next
	.use(initReactI18next)
	.init({
		lng: initialLanguage,
		fallbackLng: Locale.English,
		resources: {
			[Locale.Finnish]: { translation: fi },
			[Locale.English]: { translation: en }
		},
		// The texts are part of the app, so there is nothing to wait for.
		initAsync: false,
		// React escapes the texts.
		interpolation: { escapeValue: false }
	})
	.catch(console.log);

export default i18next;
