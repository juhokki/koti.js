import crypto from "crypto";
import { isLocale, Locale, UserRole } from "../../shared/constants.ts";
import type ServicesConfig from "../src/service/ServicesConfig.ts";
import { readConfigFile } from "../src/util/FileUtil.ts";

const username = process.argv[2];
const password = process.argv[3];
const role = process.argv[4];
const locale = process.argv[5] ?? Locale.Finnish;
const roles: string[] = Object.values(UserRole);

if (
	!username ||
	!password ||
	!role ||
	!roles.includes(role) ||
	!isLocale(locale)
) {
	throw new Error(
		`Incorrect arguments [username, password, role (${roles.join(", ")}), locale (${Object.values(Locale).join(", ")}, default ${Locale.Finnish})]`
	);
}

const config = readConfigFile<ServicesConfig>("../conf/services.json");
const userServiceConfig = config.UserService;
const salt = userServiceConfig.secret;
const hash = crypto
	.pbkdf2Sync(password, salt, 1000, 64, "sha512")
	.toString("hex");

console.log(
	"Add created user to users.json",
	JSON.stringify({ username, hash, locale, role, subscriptions: [] }, null, 4)
);
