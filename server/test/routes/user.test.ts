import express, { type Request } from "express";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { expect, test, vi } from "vitest";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getUserRouter from "../../src/service/http/routes/api/user.js";
import type PushApiService from "../../src/service/pushapi/PushApiService.js";
import TooManyLoginsError from "../../src/service/user/TooManyLoginsError.js";
import UserError from "../../src/service/user/UserError.js";
import type UserService from "../../src/service/user/UserService.js";

const mockGetSubscriptionStatus = vi.fn();
const mockAddSubscription = vi.fn();
const mockSetLocale = vi.fn();
const mockDeleteSubscription = vi.fn();
const mockVerifyBasic = vi.fn();
const mockChangePassword = vi.fn();
const user = { username: "test", locale: "fi" };
const services = new ServiceLocator(
	new Map([
		[
			"UserService",
			{
				getUserSubscriptionStatus: mockGetSubscriptionStatus,
				addUserSubscription: mockAddSubscription,
				setUserLocale: mockSetLocale,
				deleteUserSubscription: mockDeleteSubscription,
				verifyBasic: mockVerifyBasic,
				changePassword: mockChangePassword
			} as unknown as UserService
		],
		[
			"PushApiService",
			{ getPublicKey: () => "public-key" } as unknown as PushApiService
		]
	] as [string, ServiceBase][])
);

function createApp(authenticated = true) {
	const app = express();
	app.use(express.json());
	if (authenticated) {
		app.use((req, _res, next) => {
			Object.assign(req as Request, { user });
			next();
		});
	}
	app.use(getUserRouter(services));
	return app;
}

const subscription = {
	endpoint: "https://push.example/subscription",
	keys: { p256dh: "public-key", auth: "auth-key" }
};

test("Returns the public key of web-push", async () => {
	// eslint-disable-next-line
	const response = await (request(createApp()) as TestAgent).get(
		"/user/web-push"
	);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual({ publicKey: "public-key" });
});

test("Reports whether a web-push subscription exists", async () => {
	const app = createApp();
	mockGetSubscriptionStatus.mockReturnValueOnce(true);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.put("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(200);
	expect(response.body).toStrictEqual({ status: true });
	expect(mockGetSubscriptionStatus).toHaveBeenCalledWith(
		user.username,
		subscription
	);
});

test("Returns an error when checking a subscription fails", async () => {
	const app = createApp();
	mockGetSubscriptionStatus.mockImplementationOnce(() => {
		throw new Error("User not found");
	});

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.put("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(500);
});

test("Adds a web-push subscription", async () => {
	const app = createApp();

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(200);
	expect(mockAddSubscription).toHaveBeenCalledWith(
		user.username,
		subscription
	);
});

test("Returns an error when adding a subscription fails", async () => {
	const app = createApp();
	mockAddSubscription.mockImplementationOnce(() => {
		throw new Error("User not found");
	});

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.post("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(500);
});

test("Deletes a web-push subscription", async () => {
	const app = createApp();

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.delete("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(200);
	expect(mockDeleteSubscription).toHaveBeenCalledWith(
		user.username,
		subscription
	);
});

test("Returns an error when deleting a subscription fails", async () => {
	const app = createApp();
	mockDeleteSubscription.mockImplementationOnce(() => {
		throw new Error("User not found");
	});

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.delete("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(500);
});

test("Rejects requests without an authenticated user", async () => {
	const app = createApp(false);

	// eslint-disable-next-line
	const response = await (request(app) as TestAgent)
		.put("/user/web-push")
		.send(subscription);

	expect(response.status).toBe(500);
});

test("Changes the locale of the authenticated user", async () => {
	const app = createApp();

	/* eslint-disable */
	const saved = await (request(app) as TestAgent)
		.put("/user/locale")
		.send({ locale: "en", username: "other" });
	const invalid = await (request(app) as TestAgent)
		.put("/user/locale")
		.send({ locale: "sv" });
	mockSetLocale.mockImplementationOnce(() => {
		throw new Error("User not found");
	});
	const failed = await (request(app) as TestAgent)
		.put("/user/locale")
		.send({ locale: "fi" });
	/* eslint-enable */

	expect(saved.status).toBe(204);
	expect(mockSetLocale).toHaveBeenNthCalledWith(1, user.username, "en");
	expect(invalid.status).toBe(400);
	expect(failed.status).toBe(500);
	expect(mockSetLocale).toHaveBeenCalledTimes(2);
});

const changePassword = async (body: object) =>
	// eslint-disable-next-line
	await (request(createApp()) as TestAgent).put("/user/password").send(body);
const passwords = { currentPassword: "current", newPassword: "new password" };

test("Changes the password and returns a new token", async () => {
	mockVerifyBasic.mockClear();
	mockChangePassword.mockReturnValueOnce("new-token");

	const response = await changePassword({ ...passwords, username: "other" });

	expect(response.status).toBe(200);
	expect(response.body).toEqual({ token: "new-token" });
	expect(mockVerifyBasic).toHaveBeenCalledWith(
		user.username,
		"current",
		expect.any(String)
	);
	expect(mockChangePassword).toHaveBeenCalledWith(
		user.username,
		"new password"
	);
});

test.each([
	{ error: new Error("failed"), status: 403 },
	{ error: new TooManyLoginsError("test"), status: 429 }
])(
	"Responds with $status when the current password is rejected",
	async ({ error, status }) => {
		mockChangePassword.mockClear();
		mockVerifyBasic.mockImplementationOnce(() => {
			throw error;
		});

		expect((await changePassword(passwords)).status).toBe(status);
		expect(mockChangePassword).not.toHaveBeenCalled();
	}
);

test("Reports why the password was not changed", async () => {
	mockChangePassword.mockImplementationOnce(() => {
		throw new UserError("passwordTooShort", "Too short");
	});
	const rejected = await changePassword(passwords);
	expect(rejected.status).toBe(400);
	expect(rejected.body).toEqual({
		message: "Too short",
		code: "passwordTooShort"
	});

	mockChangePassword.mockImplementationOnce(() => {
		throw new Error("Disk full");
	});
	expect((await changePassword(passwords)).status).toBe(500);
	expect((await changePassword({ newPassword: "new" })).status).toBe(400);
	expect(
		(await changePassword({ ...passwords, newPassword: 12345678 })).status
	).toBe(400);
});
