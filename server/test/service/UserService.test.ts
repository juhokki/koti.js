import { expect, test, vi } from "vitest";
import type { PushSubscription } from "web-push";
import type PushApiService from "../../src/service/pushapi/PushApiService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import UserService from "../../src/service/user/UserService.js";
import TooManyLoginsError from "../../src/service/user/TooManyLoginsError.js";
import {
	FAILED_LOGIN_WINDOW_MS,
	MAX_FAILED_LOGINS
} from "../../src/service/user/FailedLogins.js";
import type UserServiceSettings from "../../src/service/user/UserServiceSettings.js";

const mockWriteFileSync = vi.hoisted(() => vi.fn());
const mockReadFileSync = vi.hoisted(() => vi.fn());
const mockAddSubscription = vi.hoisted(() => vi.fn());
const mockRemoveSubscription = vi.hoisted(() => vi.fn());

vi.mock("../../src/util/FileUtil.js", () => ({
	readConfigFile: () => JSON.parse(mockReadFileSync() as string) as unknown,
	writeConfigFile: mockWriteFileSync
}));

const services = new ServiceLocator(
	new Map([
		[
			"PushApiService",
			{
				addSubscription: mockAddSubscription,
				removeSubscription: mockRemoveSubscription
			} as unknown as PushApiService
		]
	] as [string, ServiceBase][])
);

const settings = {
	file: "./users.json",
	secret: "test-secret",
	tokenExpiration: 31536000
} satisfies UserServiceSettings;

test("UserService is created", () => {
	mockReadFileSync.mockReturnValue(JSON.stringify([]));

	const service = new UserService(services, settings);

	expect(service).not.toBe(null);
});

test("Can be started and stopped", async () => {
	const users = [{ username: "test", role: "user", locale: "fi" }];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	expect(service.getUsers()).toStrictEqual([
		expect.objectContaining({
			username: "test"
		})
	]);

	await service.stop();
});

test("Authenticates user", async () => {
	const username = "test";
	const password = "password";
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	const users = [
		{
			username: username,
			role: "user",
			hash: hash,
			locale: "fi"
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	const token = service.authenticate(username, password, "10.0.0.1");

	expect(token).not.toBe(null);
});

test("Rejects missing and invalid credentials", () => {
	const password = "password";
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	mockReadFileSync.mockReturnValue(
		JSON.stringify([{ username: "test", role: "user", hash, locale: "fi" }])
	);
	const service = new UserService(services, settings);

	expect(() => service.authenticate("", password, "10.0.0.1")).toThrow(
		"Missing credentials."
	);
	expect(() => service.authenticate("test", "", "10.0.0.1")).toThrow(
		"Missing credentials."
	);
	expect(() => service.authenticate("missing", password, "10.0.0.1")).toThrow(
		/Authentication of user .* failed/
	);
	expect(() =>
		service.authenticate("test", "wrong-password", "10.0.0.1")
	).toThrow(/Authentication of user .* failed/);
});

test("Verifies JWT token", async () => {
	const username = "test";
	const password = "password";
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	const users = [
		{
			username: username,
			role: "user",
			hash: hash,
			locale: "fi"
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	const token = service.authenticate(username, password, "10.0.0.1");
	const user = service.verifyJWT(token);

	expect(user).not.toBe(null);
	expect(user.username).toBe(username);
});

test("Rejects a valid JWT after its user is removed", () => {
	const username = "test";
	const password = "password";
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	mockReadFileSync.mockReturnValue(
		JSON.stringify([{ username, role: "user", hash, locale: "fi" }])
	);
	const service = new UserService(services, settings);
	const token = service.authenticate(username, password, "10.0.0.1");
	service.users = [];

	expect(() => service.verifyJWT(token)).toThrow(
		`Token was verified, but user ${username} does not exist.`
	);
});

test("Verifies basic auth token", async () => {
	const username = "test";
	const password = "password";
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	const users = [
		{
			username: username,
			role: "user",
			hash: hash,
			locale: "fi"
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	const user = service.verifyBasic(username, password, "10.0.0.1");

	expect(user).not.toBe(null);
	expect(user.username).toBe(username);
});

test("Rejects invalid basic credentials", () => {
	const hash = UserService.prototype.createPasswordHash(
		"password",
		settings.secret
	);
	mockReadFileSync.mockReturnValue(
		JSON.stringify([{ username: "test", role: "user", hash, locale: "fi" }])
	);
	const service = new UserService(services, settings);

	expect(() =>
		service.verifyBasic("missing", "password", "10.0.0.1")
	).toThrow("Authentication of user missing failed.");
	expect(() =>
		service.verifyBasic("test", "wrong-password", "10.0.0.1")
	).toThrow("Authentication of user test failed.");
});

test("Fetches user subscription status", async () => {
	const username = "test";
	const users = [
		{
			username: username,
			role: "user",
			locale: "fi",
			subscriptions: ["test"]
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	expect(
		service.getUserSubscriptionStatus(
			username,
			"test" as unknown as PushSubscription
		)
	).toBe(true);
	expect(
		service.getUserSubscriptionStatus(
			username,
			"false" as unknown as PushSubscription
		)
	).toBe(false);
	expect(() =>
		service.getUserSubscriptionStatus(
			"false",
			"test" as unknown as PushSubscription
		)
	).toThrow();
});

test("Add user subscription", async () => {
	const username = "test";
	const users = [
		{
			username: username,
			role: "user",
			locale: "fi",
			subscriptions: []
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	expect(service.getUsers()[0]).toStrictEqual(
		expect.objectContaining({
			subscriptions: []
		})
	);

	service.addUserSubscription(
		username,
		"test" as unknown as PushSubscription
	);

	expect(service.getUsers()[0]).toStrictEqual(
		expect.objectContaining({
			subscriptions: ["test"]
		})
	);

	expect(mockAddSubscription).toHaveBeenCalledWith(username, "test");
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(service.getUsers(), null, "\t")
	);
});

test("Remove user subscription", async () => {
	const username = "test";
	const users = [
		{
			username: username,
			role: "user",
			locale: "fi",
			subscriptions: ["test"]
		}
	];

	mockReadFileSync.mockReturnValue(JSON.stringify(users));

	const service = new UserService(services, settings);

	await service.start();

	expect(service.getUsers()[0]).toStrictEqual(
		expect.objectContaining({
			subscriptions: ["test"]
		})
	);

	service.deleteUserSubscription(
		username,
		"test" as unknown as PushSubscription
	);

	expect(service.getUsers()[0]).toStrictEqual(
		expect.objectContaining({
			subscriptions: []
		})
	);

	expect(mockRemoveSubscription).toHaveBeenCalledWith(username, "test");
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(service.getUsers(), null, "\t")
	);
});

test("Rejects subscription changes for unknown users", () => {
	mockReadFileSync.mockReturnValue(JSON.stringify([]));
	const service = new UserService(services, settings);
	const subscription = "test" as unknown as PushSubscription;

	expect(() => {
		service.addUserSubscription("missing", subscription);
	}).toThrow("User not found");
	expect(() => {
		service.deleteUserSubscription("missing", subscription);
	}).toThrow("User not found");
});

test("Does not save when the subscription to delete is absent", () => {
	mockReadFileSync.mockReturnValue(
		JSON.stringify([
			{
				username: "test",
				role: "user",
				locale: "fi",
				subscriptions: ["other"]
			}
		])
	);
	const service = new UserService(services, settings);

	service.deleteUserSubscription(
		"test",
		"missing" as unknown as PushSubscription
	);

	expect(mockRemoveSubscription).not.toHaveBeenCalled();
	expect(mockWriteFileSync).not.toHaveBeenCalled();
});

test("Handles failures while saving user changes", () => {
	mockReadFileSync.mockReturnValue(JSON.stringify([]));
	mockWriteFileSync.mockImplementationOnce(() => {
		throw new Error("Disk is full");
	});
	const service = new UserService(services, settings);

	expect(() => {
		service.saveUserChanges();
	}).not.toThrow();
});

function createService(role: string | undefined, password = "password") {
	const hash = UserService.prototype.createPasswordHash(
		password,
		settings.secret
	);
	mockReadFileSync.mockReturnValue(
		JSON.stringify([{ username: "test", hash, locale: "fi", role }])
	);
	return new UserService(services, settings);
}

test.each([undefined, "root"])("Rejects a user with role %s", (role) => {
	expect(() => createService(role)).toThrow(
		'Invalid configuration for user "test": "role" must be one of api, user, admin.'
	);
});

test("The api role can use Basic authentication but not log in", () => {
	const service = createService("api");

	expect(service.verifyBasic("test", "password", "10.0.0.1")).toEqual({
		username: "test",
		locale: "fi",
		role: "api"
	});
	expect(() => service.authenticate("test", "password", "10.0.0.1")).toThrow(
		"cannot log in"
	);
});

test("The role comes from the users file, not from the token", () => {
	const token = createService("admin").authenticate(
		"test",
		"password",
		"10.0.0.1"
	);

	expect(createService("user").verifyJWT(token).role).toBe("user");
});

test("Missing push subscriptions are read as none", () => {
	expect(createService("user").getUsers()[0]?.subscriptions).toEqual([]);
});

test("Blocks logins and Basic authentication after too many failures", () => {
	const now = Date.now();
	const dateNow = vi.spyOn(Date, "now").mockReturnValue(now);
	const service = createService("admin");

	// Different spellings of the username count as the same user.
	const names = ["test", "TEST", "\uff54est"];
	for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
		const name = names[i % names.length] ?? "";
		const attempt = () =>
			i % 2 === 0
				? service.verifyBasic(name, "wrong", "10.0.0.1")
				: service.authenticate(name, "wrong", "10.0.0.1");
		expect(attempt).toThrow("failed.");
	}

	expect(() => service.verifyBasic("test", "password", "10.0.0.1")).toThrow(
		TooManyLoginsError
	);
	expect(() => service.authenticate("test", "password", "10.0.0.1")).toThrow(
		TooManyLoginsError
	);

	// Other addresses are not affected.
	expect(service.authenticate("test", "password", "10.0.0.2")).toBeTruthy();

	dateNow.mockReturnValue(now + FAILED_LOGIN_WINDOW_MS + 1);
	expect(service.authenticate("test", "password", "10.0.0.1")).toBeTruthy();
	dateNow.mockRestore();
});

test("A successful login clears the failures", () => {
	const service = createService("admin");

	for (let i = 0; i < MAX_FAILED_LOGINS * 2; i++) {
		if (i % 5 === 0) {
			service.authenticate("test", "password", "10.0.0.1");
		} else {
			expect(() =>
				service.authenticate("test", "wrong", "10.0.0.1")
			).toThrow("failed.");
		}
	}
});

test.each([undefined, "sv"])(
	"A user with the locale %s stops the start",
	(locale) => {
		mockReadFileSync.mockReturnValue(
			JSON.stringify([{ username: "test", role: "api", locale }])
		);

		expect(() => new UserService(services, settings)).toThrow(
			'Invalid configuration for user "test": "locale" must be one of fi, en.'
		);
	}
);

test("Changes and saves the locale of a user", () => {
	mockReadFileSync.mockReturnValue(
		JSON.stringify([{ username: "test", role: "user", locale: "fi" }])
	);
	const service = new UserService(services, settings);

	service.setUserLocale("test", "en");

	expect(service.getUser("test")?.locale).toBe("en");
	expect(JSON.parse(mockWriteFileSync.mock.calls[0]?.[1] as string)).toEqual([
		expect.objectContaining({ username: "test", locale: "en" })
	]);
	expect(() => {
		service.setUserLocale("missing", "en");
	}).toThrow("User not found");
});
