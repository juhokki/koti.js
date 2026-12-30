import { afterEach, expect, test, vi } from "vitest";
import socket from "../src/socket";

afterEach(() => {
	localStorage.clear();
});

test("Every connection uses the current token", () => {
	const getAuth = () => {
		const callback = vi.fn();
		(socket.auth as (callback: (data: object) => void) => void)(callback);
		return callback.mock.calls[0]?.[0] as unknown;
	};

	localStorage.setItem("jwt", "first");
	expect(getAuth()).toEqual({ token: "Bearer first" });
	localStorage.setItem("jwt", "second");
	expect(getAuth()).toEqual({ token: "Bearer second" });
});
