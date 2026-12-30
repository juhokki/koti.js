import { expect, test, vi } from "vitest";
import type { PushSubscription } from "web-push";
import type PushApiService from "../../src/service/pushapi/PushApiService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import UserService from "../../src/service/user/UserService.js";
import * as Messages from "../../src/constants/Messages.js";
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
const mockRemoveUserSubscriptions = vi.hoisted(() => vi.fn());
const mockChangeOwner = vi.hoisted(() => vi.fn());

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
				removeSubscription: mockRemoveSubscription,
				removeUserSubscriptions: mockRemoveUserSubscriptions
			} as unknown as PushApiService
		],
		[
			"RecipeService",
			{ changeOwner: mockChangeOwner } as unknown as ServiceBase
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
		`Token was verified, but user ${username} does not exist or has a newer password.`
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

const ADDRESS = "10.0.0.1";

// Alice is an admin and Bob a user. Both have the password "password".
function createManagedService() {
	const hash = UserService.prototype.createPasswordHash(
		"password",
		settings.secret
	);
	mockReadFileSync.mockReturnValue(
		JSON.stringify([
			{ username: "alice", role: "admin", locale: "fi", hash },
			{
				username: "bob",
				role: "user",
				locale: "fi",
				hash,
				subscriptions: ["phone"]
			}
		])
	);
	mockWriteFileSync.mockReset();
	mockChangeOwner.mockReset();
	mockRemoveUserSubscriptions.mockReset();
	const service = new UserService(services, settings);
	const onChanged = vi.fn();
	service.on(Messages.USER_CHANGED, onChanged);

	return { service, onChanged };
}

const newUser = {
	username: "carol",
	password: "long enough",
	role: "user",
	locale: "en"
} as const;

test("Lists users without their password hashes", () => {
	expect(createManagedService().service.getUserPayloads()).toEqual([
		{ username: "alice", role: "admin", locale: "fi" },
		{ username: "bob", role: "user", locale: "fi" }
	]);
});

test("Creates a user who can log in", () => {
	const { service } = createManagedService();

	service.createUser({ ...newUser, username: " Äiti K. " });

	const token = service.authenticate("Äiti K.", newUser.password, ADDRESS);
	expect(service.verifyJWT(token)).toEqual({
		username: "Äiti K.",
		role: "user",
		locale: "en"
	});
	const [file, data] = mockWriteFileSync.mock.calls[0] as [string, string];
	expect(file).toBe(settings.file);
	expect(JSON.parse(data)).toHaveLength(3);
	expect(data).not.toContain(newUser.password);
});

test.each([
	{ username: "", code: "invalidUsername" },
	{ username: "with:colon", code: "invalidUsername" },
	{ username: "with/slash", code: "invalidUsername" },
	{ username: "..", code: "invalidUsername" },
	{ username: "New", code: "invalidUsername" },
	{ username: "a".repeat(65), code: "invalidUsername" },
	{ username: "ALICE", code: "usernameInUse" },
	{ password: "1234567", code: "passwordTooShort" }
])("Rejects a new user with $code: $username", ({ code, ...changes }) => {
	const { service } = createManagedService();

	expect(() => {
		service.createUser({ ...newUser, ...changes });
	}).toThrow(expect.objectContaining({ code }));
	expect(service.getUsers()).toHaveLength(2);
	expect(mockWriteFileSync).not.toHaveBeenCalled();
});

test("Changes the role and language and keeps the password and logins", () => {
	const { service, onChanged } = createManagedService();
	const token = service.authenticate("bob", "password", ADDRESS);

	service.updateUser("bob", { role: "admin", locale: "en" }, "alice");

	expect(service.verifyJWT(token)).toEqual({
		username: "bob",
		role: "admin",
		locale: "en"
	});
	expect(service.getUser("bob")?.subscriptions).toEqual(["phone"]);
	expect(mockRemoveUserSubscriptions).not.toHaveBeenCalled();
	expect(onChanged).toHaveBeenCalledExactlyOnceWith("bob");
});

test("The api role ends the notifications of the user", () => {
	const { service } = createManagedService();

	service.updateUser("bob", { role: "api", locale: "fi" }, "alice");

	expect(service.getUser("bob")?.subscriptions).toEqual([]);
	expect(mockRemoveUserSubscriptions).toHaveBeenCalledWith("bob");
});

test("Admins cannot change their own role or delete themselves", () => {
	const { service } = createManagedService();

	expect(() => {
		service.updateUser("Alice", { role: "user", locale: "fi" }, "alice");
	}).toThrow(expect.objectContaining({ code: "ownRole" }));
	expect(() => {
		service.deleteUser("Alice", "alice");
	}).toThrow(expect.objectContaining({ code: "ownDelete" }));

	service.updateUser("alice", { role: "admin", locale: "en" }, "alice");
	expect(service.getUser("alice")).toMatchObject({
		role: "admin",
		locale: "en"
	});
});

test("A password set by an admin ends the logins of the user", () => {
	const { service } = createManagedService();
	const token = service.authenticate("bob", "password", ADDRESS);
	const other = service.authenticate("alice", "password", ADDRESS);
	const update = { role: "user", locale: "fi" } as const;

	expect(() => {
		service.updateUser("bob", { ...update, password: "short" }, "alice");
	}).toThrow(expect.objectContaining({ code: "passwordTooShort" }));
	expect(service.verifyJWT(token).username).toBe("bob");

	service.updateUser("bob", { ...update, password: "new password" }, "alice");

	expect(() => service.verifyJWT(token)).toThrow("newer password");
	expect(service.getTokenUser({ username: "bob" })).toBeNull();
	expect(() => service.authenticate("bob", "password", ADDRESS)).toThrow();
	expect(service.authenticate("bob", "new password", ADDRESS)).toBeTruthy();
	expect(service.verifyJWT(other).username).toBe("alice");
});

test("Changing the password returns the only token that works", () => {
	const { service, onChanged } = createManagedService();
	const earlier = service.authenticate("bob", "password", ADDRESS);

	const token = service.changePassword("bob", "new password");

	expect(service.verifyJWT(token).username).toBe("bob");
	expect(() => service.verifyJWT(earlier)).toThrow("newer password");
	expect(onChanged).toHaveBeenCalledExactlyOnceWith("bob");
	expect(service.getUser("bob")?.subscriptions).toEqual(["phone"]);
});

test("The token survives reading the users again", () => {
	const { service } = createManagedService();
	const token = service.changePassword("bob", "new password");

	mockReadFileSync.mockReturnValue(mockWriteFileSync.mock.lastCall?.[1]);
	const restarted = new UserService(services, settings);

	expect(restarted.verifyJWT(token).username).toBe("bob");
});

test("Deletes a user and moves the recipes to the deleting user", () => {
	const { service, onChanged } = createManagedService();
	const token = service.authenticate("bob", "password", ADDRESS);

	service.deleteUser("bob", "alice");

	expect(service.getUser("bob")).toBeNull();
	expect(mockChangeOwner).toHaveBeenCalledWith("bob", "alice");
	expect(mockRemoveUserSubscriptions).toHaveBeenCalledWith("bob");
	expect(onChanged).toHaveBeenCalledExactlyOnceWith("bob");

	// A new user with the same name does not get the earlier logins.
	service.createUser({ ...newUser, username: "bob" });
	expect(() => service.verifyJWT(token)).toThrow("newer password");
});

test("Users stay as they were when saving them fails", () => {
	const { service, onChanged } = createManagedService();
	const users = service.getUsers();
	mockWriteFileSync.mockImplementation(() => {
		throw new Error("Disk full");
	});

	for (const change of [
		() => {
			service.createUser(newUser);
		},
		() => {
			service.updateUser("bob", { role: "api", locale: "en" }, "alice");
		},
		() => {
			service.deleteUser("bob", "alice");
		},
		() => service.changePassword("bob", "new password")
	]) {
		expect(change).toThrow("Disk full");
	}

	expect(service.getUsers()).toBe(users);
	expect(service.getUser("bob")?.role).toBe("user");
	expect(mockRemoveUserSubscriptions).not.toHaveBeenCalled();
	expect(onChanged).not.toHaveBeenCalled();
	mockWriteFileSync.mockReset();
});

test("Changing a missing user fails", () => {
	const { service } = createManagedService();

	expect(() => {
		service.updateUser("carol", { role: "user", locale: "fi" }, "alice");
	}).toThrow("User carol does not exist.");
	expect(() => {
		service.deleteUser("carol", "alice");
	}).toThrow("User carol does not exist.");
});

const firstAdmin = {
	username: "carol",
	password: "long enough",
	locale: "en"
} as const;

test("Creates the first admin, only when there are no users", () => {
	createManagedService();
	mockReadFileSync.mockReturnValue("[]");
	const service = new UserService(services, settings);
	expect(service.isSetupRequired()).toBe(true);

	expect(() =>
		service.createFirstAdmin({ ...firstAdmin, password: "short" })
	).toThrow(expect.objectContaining({ code: "passwordTooShort" }));
	expect(service.isSetupRequired()).toBe(true);

	const token = service.createFirstAdmin(firstAdmin);

	expect(service.verifyJWT(token)).toEqual({
		username: "carol",
		role: "admin",
		locale: "en"
	});
	expect(service.isSetupRequired()).toBe(false);
	expect(() =>
		service.createFirstAdmin({ ...firstAdmin, username: "mallory" })
	).toThrow(expect.objectContaining({ code: "setupDone" }));
	expect(service.getUsers()).toHaveLength(1);
});

test("The first admin cannot be created when there are other users", () => {
	const { service } = createManagedService();

	expect(service.isSetupRequired()).toBe(false);
	expect(() => service.createFirstAdmin(firstAdmin)).toThrow(
		expect.objectContaining({ code: "setupDone" })
	);
	expect(mockWriteFileSync).not.toHaveBeenCalled();
});

// Otherwise anyone could become an admin after the file breaks.
test.each(["", "{}", "null", "[{"])(
	"A broken users file %j stops the server instead of allowing setup",
	(content) => {
		mockReadFileSync.mockReturnValue(content);
		expect(() => new UserService(services, settings)).toThrow();
	}
);

test("A missing users file stops the server instead of allowing setup", () => {
	mockReadFileSync.mockImplementationOnce(() => {
		throw new Error("ENOENT");
	});
	expect(() => new UserService(services, settings)).toThrow("ENOENT");
});
