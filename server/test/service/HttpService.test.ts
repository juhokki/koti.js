import type { Server, Socket } from "socket.io";
import { expect, test, vi } from "vitest";
import * as Messages from "../../src/constants/Messages.js";
import type AlarmService from "../../src/service/alarm/AlarmService.js";
import type AssetService from "../../src/service/asset/AssetService.js";
import type DataService from "../../src/service/data/DataService.js";
import HttpService from "../../src/service/http/HttpService.js";
import type HttpServiceSettings from "../../src/service/http/HttpServiceSettings.js";
import type ShoppingList from "../../src/model/ShoppingList.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import type ShoppingListService from "../../src/service/shoppinglist/ShoppingListService.js";
import type UserService from "../../src/service/user/UserService.js";

const mockCreateServer = vi.hoisted(() => vi.fn());
const mockServerListen = vi.hoisted(() => vi.fn());
const mockServerClose = vi.hoisted(() => vi.fn());
const mockServerOnce = vi.hoisted(() => vi.fn());
const mockServerOff = vi.hoisted(() => vi.fn());
const mockSocketsClose = vi.hoisted(() => vi.fn());
const mockBroadcast = vi.hoisted(() => vi.fn());
const listeners = new Map<string, (...args: unknown[]) => void>();
const onListener = (event: string, listener: (...args: unknown[]) => void) => {
	listeners.set(event, listener);
};
const mockSocketsOn = vi.hoisted(() => vi.fn());
const mockAuthorize = vi.hoisted(() => vi.fn());
const mockGetTokenUser = vi.hoisted(() =>
	vi.fn(
		({
			username
		}: {
			username: string;
		}): { username: string; locale: string; role: string } | null => ({
			username,
			locale: "fi",
			role: "admin"
		})
	)
);
const mockSetShoppingList = vi.hoisted(() => vi.fn());
const mockAppSet = vi.hoisted(() => vi.fn());

vi.mock("express", () => {
	// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
	const mockExpress = vi.fn().mockImplementation(() => ({
		use: vi.fn(),
		set: mockAppSet
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
	})) as any;

	// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
	mockExpress.static = vi.fn() as unknown;
	// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
	mockExpress.json = vi.fn() as unknown;
	// eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
	mockExpress.urlencoded = vi.fn() as unknown;

	return {
		// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
		default: mockExpress,
		Router: vi.fn().mockImplementation(() => ({
			use: vi.fn(),
			get: vi.fn(),
			put: vi.fn(),
			patch: vi.fn(),
			post: vi.fn(),
			delete: vi.fn()
		}))
	};
});

vi.mock("http", () => ({
	default: {
		createServer: mockCreateServer.mockImplementation(() => ({
			listen: mockServerListen,
			close: mockServerClose,
			once: mockServerOnce,
			off: mockServerOff
		}))
	}
}));

vi.mock("socket.io", () => ({
	Server: vi.fn().mockImplementation(function () {
		return {
			use: function () {
				return this as Server;
			},
			on: function (...args: unknown[]) {
				mockSocketsOn(...args);
				return this as Server;
			},
			sockets: { sockets: new Map(), emit: mockBroadcast },
			close: mockSocketsClose
		};
	})
}));

vi.mock("@thream/socketio-jwt", () => ({
	authorize: mockAuthorize,
	UnauthorizedError: vi.fn()
}));

const settings = {
	frontend: "/test",
	port: 3000
} satisfies HttpServiceSettings;

const services = new ServiceLocator(
	new Map([
		[
			"UserService",
			{
				getSecret: () => "test-secret",
				getUsers: () => [{ username: "test" }],
				getTokenUser: mockGetTokenUser,
				on: onListener
			}
		] as unknown as UserService,
		[
			"DataService",
			{
				on: onListener,
				readLatestValues: () => [{ value: 10 }]
			} as unknown as DataService
		],
		[
			"IntegrationService",
			{
				getFailedIntegrations: () => ["OpenWeatherIntegration"]
			} as unknown as ServiceBase
		],
		[
			"AlarmService",
			{
				on: onListener,
				getAlarms: () => [{ id: "test-alarm" }]
			} as unknown as AlarmService
		],
		[
			"AssetService",
			{
				on: onListener,
				getDevices: () => [{ id: "unassigned-device" }],
				getAssets: () => [{ id: "test-asset" }],
				version: "version-1"
			} as unknown as AssetService
		],
		[
			"ShoppingListService",
			{
				on: onListener,
				getShoppingList: () => ({ items: [{ id: "item-1" }] }),
				setShoppingList: mockSetShoppingList
			} as unknown as ShoppingListService
		],
		["SystemService", {} as unknown as ServiceBase],
		["RecipeService", {} as unknown as ServiceBase]
	] as [string, ServiceBase][])
);

test("Server is created", () => {
	const service = new HttpService(services, settings);
	expect(service).not.toBe(null);
});

test("Trusts a loopback proxy by default", () => {
	mockAppSet.mockClear();
	new HttpService(services, settings);
	expect(mockAppSet).toHaveBeenCalledWith("trust proxy", "loopback");

	mockAppSet.mockClear();
	new HttpService(services, { ...settings, trustProxy: 1 });
	expect(mockAppSet).toHaveBeenCalledWith("trust proxy", 1);
});

test("Starts and stops http server", async () => {
	const service = new HttpService(services, settings);

	mockServerListen.mockImplementation(
		(port: number, callback: () => void) => {
			callback();
		}
	);

	await service.start();

	expect(mockServerListen).toHaveBeenCalled();

	mockSocketsClose.mockReturnValue(Promise.resolve());

	service.stop().catch((e: unknown) => {
		/* Ignore */
	});

	await new Promise<void>((resolve) => {
		setTimeout(() => {
			resolve();
		});
	});

	expect(mockServerClose).toHaveBeenCalled();
});

test("Start rejects when the server fails to listen", async () => {
	const service = new HttpService(services, settings);
	const error = new Error("listen EADDRINUSE");

	mockServerOnce.mockImplementationOnce(
		(event: string, callback: (error: Error) => void) => {
			callback(error);
		}
	);
	mockServerListen.mockImplementationOnce(() => undefined);

	await expect(service.start()).rejects.toBe(error);
});

test("Verifies user on socket authentication", () => {
	const service = new HttpService(services, settings);

	const user = service.onSocketAuthentication({ username: "test" });

	expect(user).toEqual({ username: "test", locale: "fi", role: "admin" });
});

test("Rejects socket authentication for an unknown user", () => {
	const service = new HttpService(services, settings);
	mockGetTokenUser.mockReturnValueOnce(null);

	expect(() =>
		service.onSocketAuthentication({ username: "missing" })
	).toThrow();
});

test("Rejects socket authentication for the api role", () => {
	const service = new HttpService(services, settings);
	mockGetTokenUser.mockReturnValueOnce({
		username: "sensor",
		locale: "fi",
		role: "api"
	});

	expect(() =>
		service.onSocketAuthentication({ username: "sensor" })
	).toThrow();
});

test("Sends failed integrations only to admins", () => {
	const service = new HttpService(services, settings);
	const mockEmit = vi.fn();

	service.onSocketConnected({
		emit: mockEmit,
		on: vi.fn(),
		user: { username: "test", locale: "fi", role: "user" }
	} as unknown as Socket);

	expect(mockEmit).toHaveBeenCalledWith(Messages.USER, {
		username: "test",
		locale: "fi",
		role: "user"
	});
	expect(mockEmit).not.toHaveBeenCalledWith(
		Messages.FAILED_INTEGRATIONS,
		expect.anything()
	);
});

test("Emits initial state on socket connection", () => {
	const service = new HttpService(services, settings);
	const mockEmit = vi.fn();
	const mockOn = vi.fn();

	const mockSocket = {
		emit: mockEmit,
		on: mockOn,
		user: { username: "test", role: "admin" }
	} as unknown as Socket;

	service.onSocketConnected(mockSocket);

	expect(mockEmit).toHaveBeenCalledTimes(7);
	expect(mockEmit).toHaveBeenNthCalledWith(1, Messages.USER, {
		username: "test",
		role: "admin"
	});
	expect(mockEmit).toHaveBeenNthCalledWith(2, Messages.DEVICES, [
		{ id: "unassigned-device" }
	]);
	expect(mockEmit).toHaveBeenNthCalledWith(
		3,
		Messages.ASSETS,
		[{ id: "test-asset" }],
		"version-1"
	);
	expect(mockEmit).toHaveBeenNthCalledWith(4, Messages.VALUES, [
		{ value: 10 }
	]);
	expect(mockEmit).toHaveBeenNthCalledWith(5, Messages.ALARMS, [
		{ id: "test-alarm" }
	]);
	expect(mockEmit).toHaveBeenNthCalledWith(6, Messages.SHOPPINGLIST, {
		items: [{ id: "item-1" }]
	});
	expect(mockEmit).toHaveBeenNthCalledWith(7, Messages.FAILED_INTEGRATIONS, [
		"OpenWeatherIntegration"
	]);

	expect(mockOn).toHaveBeenCalledWith(
		Messages.SHOPPINGLIST,
		expect.any(Function)
	);
});

test.each([Messages.DEVICE_UPDATED, Messages.MEASUREMENT_UPDATED])(
	"Broadcasts the device catalog on %s",
	(event) => {
		new HttpService(services, settings);
		mockBroadcast.mockClear();
		listeners.get(event)?.();
		expect(mockBroadcast).toHaveBeenCalledWith(Messages.DEVICES, [
			{ id: "unassigned-device" }
		]);
	}
);

test.each([
	{ shouldFail: false, expectedStatus: 200 },
	{ shouldFail: true, expectedStatus: 500 }
])(
	"Socket shopping-list handler returns $expectedStatus",
	({ shouldFail, expectedStatus }) => {
		const service = new HttpService(services, settings);
		const mockOn = vi.fn();
		const mockSocket = {
			emit: vi.fn(),
			on: mockOn,
			user: { username: "test", role: "user" }
		} as unknown as Socket;
		const shoppingList = {
			items: [{ id: "item-2" }]
		} as unknown as ShoppingList;
		const mockCallback = vi.fn();

		if (shouldFail) {
			mockSetShoppingList.mockImplementationOnce(() => {
				throw new Error("Invalid shopping list");
			});
		}

		service.onSocketConnected(mockSocket);
		const handler = mockOn.mock.calls[0]?.[1] as (
			shoppingList: ShoppingList,
			callback: (status: number) => void
		) => void;
		handler(shoppingList, mockCallback);

		expect(mockSetShoppingList).toHaveBeenCalledWith(shoppingList);
		expect(mockCallback).toHaveBeenCalledWith(expectedStatus);
	}
);

test.each([
	{
		event: Messages.VALUE_UPDATED,
		args: ["device-1", "temperature", 21],
		expected: [Messages.VALUE_UPDATED, "device-1", "temperature", 21]
	},
	{
		event: Messages.VALUE_REPEATED,
		args: ["device-1", "temperature", 21],
		expected: [Messages.VALUE_UPDATED, "device-1", "temperature", 21]
	},
	{
		event: Messages.SHOPPINGLIST,
		args: [{ items: [] }],
		expected: [Messages.SHOPPINGLIST, { items: [] }]
	},
	{
		event: Messages.ALARMS,
		args: [[{ id: "alarm-1" }]],
		expected: [Messages.ALARMS, [{ id: "alarm-1" }]]
	}
])("Broadcasts $event to all sockets", ({ event, args, expected }) => {
	new HttpService(services, settings);
	mockBroadcast.mockClear();

	listeners.get(event)?.(...args);

	expect(mockBroadcast).toHaveBeenCalledWith(...expected);
});

test("Authenticates sockets and sends the initial state on connection", () => {
	mockAuthorize.mockClear();
	mockSocketsOn.mockClear();
	const service = new HttpService(services, settings);
	const onConnected = vi
		.spyOn(service, "onSocketConnected")
		.mockImplementation(() => undefined);
	const onAuthentication = vi.spyOn(service, "onSocketAuthentication");
	const options = mockAuthorize.mock.calls[0]?.[0] as {
		secret: string;
		onAuthentication: (token: { username: string }) => unknown;
	};
	const [event, onConnection] = mockSocketsOn.mock.calls[0] as [
		string,
		(socket: Socket) => void
	];
	const socket = {} as unknown as Socket;

	expect(options.secret).toBe("test-secret");
	options.onAuthentication({ username: "test" });
	expect(onAuthentication).toHaveBeenCalledWith({ username: "test" });

	expect(event).toBe("connection");
	onConnection(socket);
	expect(onConnected).toHaveBeenCalledWith(socket);
});

test("Reports the port and the connected sockets", () => {
	const service = new HttpService(services, settings);

	expect(service.getParameters()).toEqual([
		{ name: "Port", value: 3000 },
		{ name: "Connected sockets count", value: 0 }
	]);
});

test("Closes only the connections of a changed user", () => {
	const service = new HttpService(services, settings);
	const createSocket = (username: string) => ({
		user: { username },
		conn: { close: vi.fn() }
	});
	const sockets = [
		createSocket("alice"),
		createSocket("bob"),
		createSocket("alice")
	];
	sockets.forEach((socket, index) => {
		service.sockets.sockets.sockets.set(
			String(index),
			socket as unknown as Socket
		);
	});

	listeners.get(Messages.USER_CHANGED)?.("alice");

	expect(sockets.map(({ conn }) => conn.close.mock.calls.length)).toEqual([
		1, 0, 1
	]);
});

test("Counts connections", () => {
	const service = new HttpService(services, settings);
	service.sockets.sockets.sockets.set("1", {} as unknown as Socket);

	expect(service.getConnectionCount()).toBe(1);
	expect(service.takeRequestCounts()).toEqual({
		requests: 0,
		failedRequests: 0,
		durationMs: 0
	});
});
