import "i18next";
import type fi from "./fi.json";

// A misspelled key fails the build.
declare module "i18next" {
	interface CustomTypeOptions {
		resources: { translation: typeof fi };
	}
}
