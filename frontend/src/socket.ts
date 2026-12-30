import io, { type Socket } from "socket.io-client";
import AuthUtil from "./util/AuthUtil";
import type { ClientEvents, ServerEvents } from "../../shared/events";

const socket: Socket<ServerEvents, ClientEvents> = io("/", {
	path: "/socket",
	transports: ["polling", "websocket"],
	autoConnect: false,
	// Read on every connect, as the token changes with the password.
	auth: (callback) => {
		callback({ token: AuthUtil.buildAuthorization() });
	}
});

export default socket;
