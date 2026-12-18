import eslint from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

export default tseslint.config(
	{
		languageOptions: {
			globals: {
				...globals.node
			},
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname
			}
		}
	},
	eslint.configs.recommended,
	...tseslint.configs.strictTypeChecked,
	...tseslint.configs.stylisticTypeChecked,
	prettier,
	{
		rules: {
			"@typescript-eslint/no-unused-vars": [
				"error",
				{
					args: "none",
					caughtErrors: "none"
				}
			],
			"no-console": "error",
			// Added to strictTypeChecked in typescript-eslint 8.76. Model classes
			// are used as data shapes filled from JSON and object literals, and
			// ServiceLocator returns typed services from a shared map.
			"@typescript-eslint/no-unsafe-class-instance-assignment": "off"
		}
	},
	{
		ignores: [
			"node_modules/",
			"coverage/",
			"package-lock.json",
			"eslint.config.js",
			".prettierrc.js",
			"scripts/"
		]
	}
);
