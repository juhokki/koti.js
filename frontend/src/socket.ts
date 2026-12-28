import io, { type Socket } from "socket.io-client";
import type { ClientEvents, ServerEvents } from "../../shared/events";

const socket: Socket<ServerEvents, ClientEvents> = io("/", {
	path: "/socket",
	transports: ["polling", "websocket"],
	autoConnect: false
});

export default socket;
