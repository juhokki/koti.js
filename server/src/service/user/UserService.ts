import jwt from "jsonwebtoken";
import { type PushSubscription } from "web-push";
import crypto from "crypto";
import ServiceBase from "../ServiceBase.ts";
import User from "../../model/User.ts";
import {
	isLocale,
	Locale,
	MIN_PASSWORD_LENGTH,
	UserErrorCode,
	UserRole
} from "../../../../shared/constants.ts";
import * as Messages from "../../constants/Messages.ts";
import FailedLogins from "./FailedLogins.ts";
import TooManyLoginsError from "./TooManyLoginsError.ts";
import type UserServiceSettings from "./UserServiceSettings.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type { User as UserPayload } from "../../../../shared/model.ts";
import type UserConfig from "./UserConfig.ts";
import { readConfigFile, writeConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/log/logger.ts";
import UserError from "./UserError.ts";
import UserNotFoundError from "./UserNotFoundError.ts";
import type {
	CreateUserRequest,
	Parameter,
	SetupRequest,
	UpdateUserRequest
} from "../../../../shared/api.ts";

const MAX_USERNAME_LENGTH = 64;
// Usernames are also used in paths and in basic authentication, where a colon
// ends the username.
const USERNAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._@-]*$/u;
// The path of the page for creating a user.
const RESERVED_USERNAME = "new";

export interface TokenPayload {
	username: string;
	tokenId?: string;
}

export default class UserService extends ServiceBase {
	options: UserServiceSettings;
	users: User[];
	private readonly failedLogins = new FailedLogins();

	constructor(services: ServiceLocator, options: UserServiceSettings) {
		super(services);

		this.options = options;
		this.users = this.readUsersFromFile();

		if (this.isSetupRequired()) {
			logger.warn(
				"There are no users. Anyone who opens the login page can create the first admin."
			);
		}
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
				userConfig.subscriptions ?? [],
				userConfig.tokenId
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

		const token = this.createToken(user);
		logger.debug({ username: user.username }, "User authenticated.");

		return token;
	}

	// The role is not included, it is always read from the users file.
	private createToken(user: User): string {
		return jwt.sign(
			{
				username: user.username,
				locale: user.locale,
				...(user.tokenId !== undefined && { tokenId: user.tokenId })
			},
			this.getSecret(),
			{
				expiresIn: this.options.tokenExpiration
			} satisfies jwt.SignOptions
		);
	}

	/** The user of a token, or null if the token no longer works. */
	getTokenUser({ username, tokenId }: TokenPayload): User | null {
		const user = this.getUser(username);

		return user && user.tokenId === tokenId ? user : null;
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
		const decoded = jwt.verify(token, this.getSecret()) as TokenPayload;
		const user = this.getTokenUser(decoded);

		if (!user) {
			throw new Error(
				`Token was verified, but user ${decoded.username} does not exist or has a newer password.`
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

	/** Users without their password hashes. */
	getUserPayloads(): UserPayload[] {
		return this.users.map((user) => this.toPayload(user));
	}

	/**
	 * Whether the first admin has not been created yet. Never true because of a
	 * missing or broken users file, as the server does not start with one.
	 */
	isSetupRequired(): boolean {
		return this.users.length === 0;
	}

	/** Creates the first admin and logs in, returns a token. */
	createFirstAdmin(request: SetupRequest): string {
		if (!this.isSetupRequired()) {
			throw new UserError(
				UserErrorCode.SetupDone,
				"The first admin has already been created."
			);
		}

		return this.createToken(
			this.createUser({ ...request, role: UserRole.Admin })
		);
	}

	createUser(request: CreateUserRequest): User {
		const username = request.username.trim().normalize();

		if (
			username.length > MAX_USERNAME_LENGTH ||
			!USERNAME_PATTERN.test(username) ||
			this.compareUsernames(username, RESERVED_USERNAME)
		) {
			throw new UserError(
				UserErrorCode.InvalidUsername,
				"The username is not allowed."
			);
		}

		if (this.getUser(username)) {
			throw new UserError(
				UserErrorCode.UsernameInUse,
				`User ${username} already exists.`
			);
		}

		const user = new User(
			username,
			this.createNewPasswordHash(request.password),
			request.locale,
			request.role,
			[],
			crypto.randomUUID()
		);

		this.replaceUsers([...this.users, user]);
		logger.info({ username, role: request.role }, "Created user.");

		return user;
	}

	/** Changes a user. Admins cannot change their own role. */
	updateUser(
		username: string,
		{ role, locale, password }: UpdateUserRequest,
		changedBy: string
	): void {
		const user = this.getExistingUser(username);

		if (role !== user.role && this.compareUsernames(username, changedBy)) {
			throw new UserError(
				UserErrorCode.OwnRole,
				"Users cannot change their own role."
			);
		}

		// Users of the api role cannot log in to cancel notifications.
		const keepsSubscriptions = role !== UserRole.Api;

		this.replaceUser(
			user,
			new User(
				user.username,
				password === undefined
					? user.hash
					: this.createNewPasswordHash(password),
				locale,
				role,
				keepsSubscriptions ? user.subscriptions : [],
				password === undefined ? user.tokenId : crypto.randomUUID()
			)
		);

		if (!keepsSubscriptions) {
			this.services
				.getPushApiService()
				.removeUserSubscriptions(user.username);
		}

		logger.info(
			{
				username: user.username,
				role,
				passwordChanged: password !== undefined
			},
			"Changed user."
		);
		this.emit(Messages.USER_CHANGED, user.username);
	}

	/** Deletes a user. The recipes of the user move to the deleting user. */
	deleteUser(username: string, deletedBy: string): void {
		const user = this.getExistingUser(username);

		if (this.compareUsernames(username, deletedBy)) {
			throw new UserError(
				UserErrorCode.OwnDelete,
				"Users cannot delete themselves."
			);
		}

		this.services.getRecipeService().changeOwner(user.username, deletedBy);
		this.replaceUsers(this.users.filter((other) => other !== user));
		this.services
			.getPushApiService()
			.removeUserSubscriptions(user.username);
		logger.info({ username: user.username }, "Deleted user.");
		this.emit(Messages.USER_CHANGED, user.username);
	}

	/** Changes the password. Returns a new token, as earlier ones stop working. */
	changePassword(username: string, password: string): string {
		const user = this.getExistingUser(username);
		const changed = new User(
			user.username,
			this.createNewPasswordHash(password),
			user.locale,
			user.role,
			user.subscriptions,
			crypto.randomUUID()
		);

		this.replaceUser(user, changed);
		logger.info({ username: user.username }, "Changed password.");
		this.emit(Messages.USER_CHANGED, user.username);

		return this.createToken(changed);
	}

	private getExistingUser(username: string): User {
		const user = this.getUser(username);

		if (!user) {
			throw new UserNotFoundError(username);
		}

		return user;
	}

	private createNewPasswordHash(password: string): string {
		if (password.length < MIN_PASSWORD_LENGTH) {
			throw new UserError(
				UserErrorCode.PasswordTooShort,
				`The password must have at least ${String(MIN_PASSWORD_LENGTH)} characters.`
			);
		}

		return this.createPasswordHash(password, this.getSecret());
	}

	private replaceUser(user: User, changed: User): void {
		this.replaceUsers(
			this.users.map((other) => (other === user ? changed : other))
		);
	}

	// The users are taken into use only after they have been saved.
	private replaceUsers(users: User[]): void {
		writeConfigFile(this.options.file, JSON.stringify(users, null, "\t"));
		this.users = users;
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
