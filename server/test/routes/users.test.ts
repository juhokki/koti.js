import express, { type Request } from "express";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { beforeEach, expect, test, vi } from "vitest";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import getUsersRouter from "../../src/service/http/routes/api/users.js";
import UserError from "../../src/service/user/UserError.js";
import UserNotFoundError from "../../src/service/user/UserNotFoundError.js";
import type UserService from "../../src/service/user/UserService.js";

const mockUserService = {
	getUserPayloads: vi.fn(),
	createUser: vi.fn(),
	updateUser: vi.fn(),
	deleteUser: vi.fn()
};
const services = new ServiceLocator(
	new Map([["UserService", mockUserService as unknown as UserService]] as [
		string,
		ServiceBase
	][])
);
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
	Object.assign(req as Request, { user: { username: "admin" } });
	next();
});
app.use(getUsersRouter(services));

const send = async (
	method: "get" | "post" | "put" | "delete",
	path: string,
	body?: object
) =>
	// eslint-disable-next-line
	await (request(app) as TestAgent)[method](path).send(body);

const newUser = {
	username: "alice",
	password: "long enough",
	role: "user",
	locale: "fi"
};

beforeEach(() => {
	vi.resetAllMocks();
});

test("Lists the users", async () => {
	const users = [{ username: "alice", role: "user", locale: "fi" }];
	mockUserService.getUserPayloads.mockReturnValueOnce(users);

	const response = await send("get", "/system/users");

	expect(response.status).toBe(200);
	expect(response.body).toEqual(users);
});

test("Creates a user from the known fields", async () => {
	const response = await send("post", "/system/users", {
		...newUser,
		hash: "hash"
	});

	expect(response.status).toBe(201);
	expect(mockUserService.createUser).toHaveBeenCalledWith(newUser);
});

test("Changes and deletes a user as the logged in user", async () => {
	const update = { role: "admin", locale: "en" };
	const path = `/system/users/${encodeURIComponent("Äiti K.")}`;

	expect((await send("put", path, update)).status).toBe(204);
	expect(mockUserService.updateUser).toHaveBeenCalledWith(
		"Äiti K.",
		update,
		"admin"
	);
	expect((await send("delete", path)).status).toBe(204);
	expect(mockUserService.deleteUser).toHaveBeenCalledWith("Äiti K.", "admin");
});

test.each([
	{ role: "owner" },
	{ locale: "sv" },
	{ password: 12345678 },
	{ password: undefined },
	{ username: ["alice"] }
])("Rejects an invalid new user: %j", async (changes) => {
	const response = await send("post", "/system/users", {
		...newUser,
		...changes
	});

	expect(response.status).toBe(400);
	expect(mockUserService.createUser).not.toHaveBeenCalled();
});

test("Rejects an invalid change", async () => {
	expect((await send("put", "/system/users/alice", {})).status).toBe(400);
	expect((await send("put", "/system/users/alice")).status).toBe(400);
	expect(mockUserService.updateUser).not.toHaveBeenCalled();
});

test.each([
	{
		error: new UserError("ownDelete", "Not allowed"),
		status: 400,
		body: { message: "Not allowed", code: "ownDelete" }
	},
	{ error: new UserNotFoundError("alice"), status: 404, body: {} },
	{
		error: new Error("Disk full"),
		status: 500,
		body: { message: "Disk full" }
	}
])("Responds with $status to $error", async ({ error, status, body }) => {
	for (const mock of [
		mockUserService.createUser,
		mockUserService.updateUser,
		mockUserService.deleteUser
	]) {
		mock.mockImplementationOnce(() => {
			throw error;
		});
	}

	for (const response of [
		await send("post", "/system/users", newUser),
		await send("put", "/system/users/alice", newUser),
		await send("delete", "/system/users/alice")
	]) {
		expect(response.status).toBe(status);
		expect(response.body).toEqual(body);
	}
});
