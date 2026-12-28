import jwt from "jsonwebtoken";
import { type PushSubscription } from "web-push";
import crypto from "crypto";
import ServiceBase from "../ServiceBase.ts";
import User from "../../model/User.ts";
import { isLocale, Locale, UserRole } from "../../../../shared/constants.ts";
import FailedLogins from "./FailedLogins.ts";
import TooManyLoginsError from "./TooManyLoginsError.ts";
import type UserServiceSettings from "./UserServiceSettings.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type { User as UserPayload } from "../../../../shared/model.ts";
import type UserConfig from "./UserConfig.ts";
import { readConfigFile, writeConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/logger.ts";
import type { Parameter } from "../../../../shared/api.ts";

export default class UserService extends ServiceBase {
	options: UserServiceSettings;
	users: User[];
	private readonly failedLogins = new FailedLogins();

	constructor(services: ServiceLocator, options: UserServiceSettings) {
		super(services);

		this.options = options;
		this.users = this.readUsersFromFile();
	}

	override getParameters(): Parameter[] {
		return [{ name: "Users count", value: this.users.length }];
	}

	readUsersFromFile(): User[] {
		const config = readConfigFile<UserConfig[]>(this.options.file);

		return config.map((userConfig) => {
			if (!Object.values(UserRole).includes(userConfig.role)) {
				throw new Error(
					`Invalid configuration for user "${userConfig.username}": "role" must be one of ${Object.values(UserRole).join(", ")}.`
				);
			}

			if (!isLocale(userConfig.locale)) {
				throw new Error(
					`Invalid configuration for user "${userConfig.username}": "locale" must be one of ${Object.values(Locale).join(", ")}.`
				);
			}

			return new User(
				userConfig.username,
				userConfig.hash,
				userConfig.locale,
				userConfig.role,
				userConfig.subscriptions ?? []
			);
		});
	}

	getUsers(): User[] {
		return this.users;
	}

	/** Logs in to the UI, returns a token. */
	authenticate(username: string, password: string, address: string): string {
		const user = this.verifyPassword(username, password, address);

		if (user.role === UserRole.Api) {
			throw new Error(
				`User ${user.username} has the api role and cannot log in.`
			);
		}

		// The role is not included, it is always read from the users file.
		const token = jwt.sign(
			{ username: user.username, locale: user.locale },
			this.getSecret(),
			{
				expiresIn: this.options.tokenExpiration
			} satisfies jwt.SignOptions
		);

		logger.debug({ username: user.username }, "User authenticated.");

		return token;
	}

	// Failures are counted per user and client address. After too many, also
	// the right password is rejected for a while.
	private verifyPassword(
		username: string,
		password: string,
		address: string
	): User {
		if (
			typeof username !== "string" ||
			typeof password !== "string" ||
			!username ||
			!password
		) {
			throw new Error("Missing credentials.");
		}

		const user = this.getUser(username);
		const key = `${address}:${user?.username ?? username}`;

		if (this.failedLogins.isBlocked(key)) {
			throw new TooManyLoginsError(username);
		}

		if (
			user?.hash !== this.createPasswordHash(password, this.getSecret())
		) {
			this.failedLogins.add(key);
			throw new Error(`Authentication of user ${username} failed.`);
		}

		this.failedLogins.clear(key);

		return user;
	}

	private toPayload(user: User): UserPayload {
		return {
			username: user.username,
			locale: user.locale,
			role: user.role
		};
	}

	createPasswordHash(password: string, secret: string): string {
		return crypto
			.pbkdf2Sync(password, secret, 1000, 64, "sha512")
			.toString("hex");
	}

	verifyJWT(token: string): UserPayload {
		const decoded = jwt.verify(token, this.getSecret()) as {
			username: string;
		};
		const user = this.getUser(decoded.username);

		if (!user) {
			throw new Error(
				`Token was verified, but user ${decoded.username} does not exist.`
			);
		}

		return this.toPayload(user);
	}

	verifyBasic(
		username: string,
		password: string,
		address: string
	): UserPayload {
		return this.toPayload(this.verifyPassword(username, password, address));
	}

	getSecret(): string {
		return this.options.secret;
	}

	getUser(username: string): User | null {
		const user = this.getUsers().find((user) =>
			this.compareUsernames(user.username, username)
		);

		if (!user) {
			return null;
		}

		return user;
	}

	getUserHash(username: string): string | null {
		const user = this.getUsers().find((user) =>
			this.compareUsernames(user.username, username)
		);

		if (!user) {
			return null;
		}

		return user.hash;
	}

	compareUsernames(a: string, b: string): boolean {
		return a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
	}

	setUserLocale(username: string, locale: Locale): void {
		const user = this.getUser(username);

		if (!user) {
			throw new Error("User not found");
		}

		user.locale = locale;
		this.saveUserChanges();
		logger.debug({ username: user.username, locale }, "Changed locale.");
	}

	getUserSubscriptionStatus(
		username: string,
		subscription: PushSubscription
	): boolean {
		const user = this.getUser(username);

		if (!user) {
			throw new Error("User not found");
		}

		const userSub = user.subscriptions.find(
			(s) => JSON.stringify(s) === JSON.stringify(subscription)
		);

		return !!userSub;
	}

	addUserSubscription(
		username: string,
		subscription: PushSubscription
	): void {
		const user = this.getUser(username);

		if (!user) {
			throw new Error("User not found");
		}

		this.services
			.getPushApiService()
			.addSubscription(user.username, subscription);
		user.subscriptions.push(subscription);
		this.saveUserChanges();
		logger.debug(
			{
				username: user.username,
				subscriptions: user.subscriptions.length
			},
			"Added push subscription."
		);
	}

	deleteUserSubscription(
		username: string,
		subscription: PushSubscription
	): void {
		const user = this.getUser(username);

		if (!user) {
			throw new Error("User not found");
		}

		const userSub = user.subscriptions.find(
			(s) => JSON.stringify(s) === JSON.stringify(subscription)
		);

		if (userSub) {
			this.services
				.getPushApiService()
				.removeSubscription(user.username, userSub);
			user.subscriptions.splice(user.subscriptions.indexOf(userSub), 1);
			this.saveUserChanges();
			logger.debug(
				{
					username: user.username,
					subscriptions: user.subscriptions.length
				},
				"Removed push subscription."
			);
		} else {
			logger.warn("Unable to find user subscription.");
		}
	}

	saveUserChanges(): void {
		try {
			const userData = JSON.stringify(this.getUsers(), null, "\t");
			writeConfigFile(this.options.file, userData);

			logger.debug("Wrote to users file.");
		} catch (e) {
			logger.error(e, "Failed to save users file.");
		}
	}
}
