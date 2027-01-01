import express, { type Express } from "express";
import { Socket, Server as SocketIOServer } from "socket.io";
import { authorize, UnauthorizedError } from "@thream/socketio-jwt";
import http, { Server } from "http";
import ServiceBase from "../ServiceBase.ts";
import * as Messages from "../../constants/Messages.ts";
import { UserRole } from "../../../../shared/constants.ts";
import RequestCounter, { type RequestCounts } from "./RequestCounter.ts";
import getRouter from "./routes/index.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type HttpServiceSettings from "./HttpServiceSettings.ts";
import type {
	Alarm,
	ShoppingList,
	User as UserPayload,
	Value
} from "../../../../shared/model.ts";
import type { ClientEvents, ServerEvents } from "../../../../shared/events.ts";
import type { TokenPayload } from "../user/UserService.ts";
import logger from "../../util/log/logger.ts";
import type { Parameter } from "../../../../shared/api.ts";

export default class HttpService extends ServiceBase {
	options: HttpServiceSettings;
	httpServer: Server;
	express: Express;
	sockets: SocketIOServer<ClientEvents, ServerEvents>;
	private readonly requestCounter = new RequestCounter();

	constructor(services: ServiceLocator, options: HttpServiceSettings) {
		super(services);

		this.options = options;
		this.httpServer = this.setupHttpServer();
		this.express = this.setupExpress();
		this.sockets = this.setupSockets();
	}

	override getParameters(): Parameter[] {
		return [
			{ name: "Port", value: this.options.port },
			{
				name: "Connected sockets count",
				value: this.getConnectionCount()
			}
		];
	}

	getConnectionCount(): number {
		return this.sockets.sockets.sockets.size;
	}

	/** HTTP requests since the previous call, without those of the sockets. */
	takeRequestCounts(): RequestCounts {
		return this.requestCounter.takeCounts();
	}

	override async start() {
		await new Promise<void>((resolve, reject) => {
			// Reject on startup errors, e.g. when the port is already in use.
			const onError = (error: Error) => {
				reject(error);
			};

			this.httpServer.once("error", onError);
			this.httpServer.listen(this.options.port, () => {
				this.httpServer.off("error", onError);
				logger.info(
					`HTTP server started. Listening at port ${this.options.port.toString()}.`
				);
				resolve();
			});
		});
	}

	override async stop() {
		await this.sockets.close();
		logger.info("Socket server closed.");

		await new Promise<void>((resolve) => {
			this.httpServer.close(() => {
				logger.info("HTTP server closed.");
				resolve();
			});
		});
	}

	setupHttpServer() {
		return http.createServer((req, res) => {
			this.express(req, res);
		});
	}

	setupExpress() {
		const app = express();
		app.set("trust proxy", this.options.trustProxy ?? "loopback");
		app.use(this.requestCounter.middleware);
		app.use(getRouter(this.services, this.options));

		return app;
	}

	setupSockets() {
		const sockets = new SocketIOServer<ClientEvents, ServerEvents>(
			this.httpServer,
			{
				path: "/socket"
			}
		);

		sockets
			.use(
				authorize({
					secret: this.services.getUserService().getSecret(),
					onAuthentication: (decodedToken: TokenPayload) =>
						this.onSocketAuthentication(decodedToken)
				})
			)
			.on("connection", (socket) => {
				this.onSocketConnected(socket);
			});

		this.services
			.getAssetService()
			.on(Messages.DEVICE_UPDATED, (deviceId, measurementId) =>
				this.sockets.sockets.emit(
					Messages.DEVICES,
					this.services.getAssetService().getDevices()
				)
			);

		this.services
			.getAssetService()
			.on(Messages.MEASUREMENT_UPDATED, (deviceId, measurementId) =>
				this.sockets.sockets.emit(
					Messages.DEVICES,
					this.services.getAssetService().getDevices()
				)
			);

		// Repeated values are also sent, for their new time.
		for (const message of [
			Messages.VALUE_UPDATED,
			Messages.VALUE_REPEATED
		]) {
			this.services
				.getDataService()
				.on(
					message,
					(deviceId: string, measurementId: string, value: Value) =>
						this.sockets.sockets.emit(
							Messages.VALUE_UPDATED,
							deviceId,
							measurementId,
							value
						)
				);
		}

		this.services
			.getShoppingListService()
			.on(Messages.SHOPPINGLIST, (shoppingList: ShoppingList) =>
				this.sockets.sockets.emit(Messages.SHOPPINGLIST, shoppingList)
			);

		this.services
			.getAlarmService()
			.on(Messages.ALARMS, (alarms: Alarm[]) =>
				this.sockets.sockets.emit(Messages.ALARMS, alarms)
			);

		this.services
			.getUserService()
			.on(Messages.USER_CHANGED, (username: string) => {
				this.closeUserSockets(username);
			});

		return sockets;
	}

	// The browser reconnects by itself and gets the changed user, or is logged
	// out if its token no longer works. It would not reconnect after
	// socket.disconnect().
	private closeUserSockets(username: string) {
		for (const socket of this.sockets.sockets.sockets.values()) {
			if ((socket.user as UserPayload).username === username) {
				socket.conn.close();
			}
		}
	}

	// Returns the user, with the current role, for onSocketConnected.
	onSocketAuthentication(decodedToken: TokenPayload): UserPayload {
		const user = this.services.getUserService().getTokenUser(decodedToken);

		if (!user || user.role === UserRole.Api) {
			logger.warn(
				{ username: decodedToken.username },
				"Socket authentication rejected, user does not exist, has a newer password or has the api role."
			);
			throw new UnauthorizedError("invalid_token", {
				message: `Decoded user ${decodedToken.username} does not exist, has a newer password or has the api role.`
			});
		}

		return {
			username: user.username,
			locale: user.locale,
			role: user.role
		};
	}

	onSocketConnected(socket: Socket<ClientEvents, ServerEvents>) {
		const user = socket.user as UserPayload;

		socket.emit(Messages.USER, user);
		socket.emit(
			Messages.DEVICES,
			this.services.getAssetService().getDevices()
		);
		socket.emit(
			Messages.ASSETS,
			this.services.getAssetService().getAssets(),
			this.services.getAssetService().version
		);
		socket.emit(
			Messages.VALUES,
			this.services.getDataService().readLatestValues()
		);
		socket.emit(
			Messages.ALARMS,
			this.services.getAlarmService().getAlarms()
		);
		socket.emit(
			Messages.SHOPPINGLIST,
			this.services.getShoppingListService().getShoppingList()
		);
		if (user.role === UserRole.Admin) {
			socket.emit(
				Messages.FAILED_INTEGRATIONS,
				this.services.getIntegrationService().getFailedIntegrations()
			);
		}
		socket.on(Messages.SHOPPINGLIST, (shoppingList, callback) => {
			try {
				this.services
					.getShoppingListService()
					.setShoppingList(shoppingList);
				callback(200);
			} catch (e) {
				callback(500);
			}
		});
	}
}
