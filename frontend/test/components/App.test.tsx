import {
	act,
	cleanup,
	fireEvent,
	render,
	screen
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "../../src/components/App";

const socketMock = vi.hoisted(() => ({
	auth: {},
	on: vi.fn(),
	off: vi.fn(),
	once: vi.fn(),
	connect: vi.fn(),
	disconnect: vi.fn()
}));

vi.mock("../../src/socket", () => ({ default: socketMock }));

afterEach(() => {
	cleanup();
	localStorage.clear();
	vi.clearAllMocks();
});

test("Redirects unauthenticated users to login", async () => {
	localStorage.clear();
	render(
		<MemoryRouter initialEntries={["/"]}>
			<App />
		</MemoryRouter>
	);

	expect(
		await screen.findByRole("button", { name: "Kirjaudu" })
	).toBeTruthy();
	expect(socketMock.connect).not.toHaveBeenCalled();
});

test("Navigates from home to the root asset through the wildcard route", () => {
	localStorage.setItem("jwt", "saved-token");
	render(
		<MemoryRouter initialEntries={["/"]}>
			<App />
		</MemoryRouter>
	);
	act(() => {
		for (const [event, listener] of socketMock.on.mock.calls as [
			string,
			(data: unknown) => void
		][]) {
			if (event === "assets") {
				listener([
					{
						id: "root",
						name: "Root asset",
						icon: "home",
						links: [],
						deviceIds: []
					}
				]);
			}
			if (event === "devices") {
				listener([]);
			}
		}
	});
	fireEvent.click(screen.getByText("Kodinohjaus"));
	expect(screen.getByText("Root asset")).toBeTruthy();
});

test("Connects with a saved token and redirects away from login", async () => {
	localStorage.setItem("jwt", "saved-token");
	render(
		<MemoryRouter initialEntries={["/login"]}>
			<App />
		</MemoryRouter>
	);

	expect(await screen.findByText("Ostoslista")).toBeTruthy();
	expect(socketMock.auth).toEqual({ token: "Bearer saved-token" });
	expect(socketMock.connect).toHaveBeenCalled();
	expect(socketMock.on).toHaveBeenCalledWith(
		"connect_error",
		expect.any(Function)
	);
});

function getConnectErrorListeners() {
	return (socketMock.on.mock.calls as [string, (error: unknown) => void][])
		.filter(([event]) => event === "connect_error")
		.map(([, listener]) => listener);
}

test("Registers the connect error listener once across re-renders", async () => {
	localStorage.setItem("jwt", "saved-token");
	render(
		<MemoryRouter initialEntries={["/"]}>
			<App />
		</MemoryRouter>
	);

	fireEvent.click(await screen.findByText("Ostoslista"));

	expect(getConnectErrorListeners()).toHaveLength(1);
	expect(socketMock.connect).toHaveBeenCalledOnce();
});

test("Logs out when the socket rejects the token", async () => {
	localStorage.setItem("jwt", "expired-token");
	render(
		<MemoryRouter initialEntries={["/"]}>
			<App />
		</MemoryRouter>
	);

	const [onConnectError] = getConnectErrorListeners();

	// Other connection errors keep the session.
	act(() => {
		onConnectError?.(new Error("xhr poll error"));
	});
	expect(localStorage.getItem("jwt")).toBe("expired-token");

	act(() => {
		onConnectError?.(
			Object.assign(new Error("jwt expired"), {
				data: { type: "UnauthorizedError" }
			})
		);
	});

	expect(localStorage.getItem("jwt")).toBeNull();
	expect(socketMock.disconnect).toHaveBeenCalled();
	expect(socketMock.off).toHaveBeenCalledWith(
		"connect_error",
		onConnectError
	);
	expect(
		await screen.findByRole("button", { name: "Kirjaudu" })
	).toBeTruthy();
});
