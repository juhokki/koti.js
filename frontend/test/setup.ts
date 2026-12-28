import { beforeEach } from "vitest";
import i18next from "../src/i18n";
import { Locale } from "../../shared/constants";

// The tests check the Finnish texts unless they change the language.
beforeEach(async () => {
	await i18next.changeLanguage(Locale.Finnish);
});
