import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UserError from "../../../src/api/UserError";
import UserDetails from "../../../src/components/user/UserDetails";
import { UserContext } from "../../../src/context/UserContext";
import { UserRole } from "../../../../shared/constants";
import type { User } from "../../../../shared/model";

const mockCheckSubscription = vi.hoisted(() => vi.fn());
const mockSetLocale = vi.hoisted(() => vi.fn());
const mockChangePassword = vi.hoisted(() => vi.fn());
const mockConnect = vi.hoisted(() => vi.fn());
const mockGetPublicKey = vi.hoisted(() => vi.fn());
const mockSubscribe = vi.hoisted(() => vi.fn());
const mockCancelSubscription = vi.hoisted(() => vi.fn());
const mockDisconnect = vi.hoisted(() => vi.fn());
const mockUnsubscribe = vi.hoisted(() => vi.fn().mockResolvedValue(true));

vi.mock("../../../src/api/UserApi", () => ({
	default: {
		setLocale: mockSetLocale,
		changePassword: mockChangePassword
	}
}));

vi.mock("../../../src/api/WebPushApi", () => ({
	default: {
		getPublicKey: mockGetPublicKey,
		checkSubscription: mockCheckSubscription,
		subscribe: mockSubscribe,
		cancelSubscription: mockCancelSubscription
	}
}));

vi.mock("../../../src/socket", () => ({
	default: { connect: mockConnect, disconnect: mockDisconnect }
}));

const user: User = { username: "alice", locale: "fi", role: UserRole.User };
const subscription = {
	endpoint: "https://push.example/endpoint",
	toJSON: () => ({ endpoint: "https://push.example/endpoint" }),
	unsubscribe: mockUnsubscribe
} as unknown as PushSubscription;
const originalServiceWorkerDescriptor = Object.getOwnPropertyDescriptor(
	navigator,
	"serviceWorker"
);

function setServiceWorker(ready: Promise<ServiceWorkerRegistration>) {
	Object.defineProperty(navigator, "serviceWorker", {
		configurable: true,
		value: { ready }
	});
}

function renderUser() {
	const setUser = vi.fn();
	return {
		setUser,
		...render(
			<UserContext.Provider value={{ user, setUser }}>
				<MemoryRouter initialEntries={["/user"]}>
					<Routes>
						<Route path="/user" element={<UserDetails />} />
						<Route path="/login" element={<p>Login page</p>} />
					</Routes>
				</MemoryRouter>
			</UserContext.Provider>
		)
	};
}

async function findEnabledSwitch() {
	await waitFor(() => {
		expect(screen.getByRole<HTMLInputElement>("switch").disabled).toBe(
			false
		);
	});
	return screen.getByRole<HTMLInputElement>("switch");
}

beforeEach(() => {
	vi.stubGlobal("PushManager", vi.fn());
	mockGetPublicKey.mockReset().mockResolvedValue("public-key");
	mockCheckSubscription.mockReset();
	mockSubscribe.mockReset();
	mockCancelSubscription.mockReset();
	mockDisconnect.mockReset();
	mockConnect.mockReset();
	mockChangePassword.mockReset();
	mockUnsubscribe.mockReset().mockResolvedValue(true);
	localStorage.clear();
	localStorage.setItem("jwt", "token");
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	if (originalServiceWorkerDescriptor) {
		Object.defineProperty(
			navigator,
			"serviceWorker",
			originalServiceWorkerDescriptor
		);
	} else {
		Reflect.deleteProperty(navigator, "serviceWorker");
	}
	localStorage.clear();
});

test("Displays user details and enabled status for an existing subscription", async () => {
	const pushManager = {
		getSubscription: vi.fn().mockResolvedValue(subscription)
	};
	setServiceWorker(
		Promise.resolve({ pushManager } as unknown as ServiceWorkerRegistration)
	);
	mockCheckSubscription.mockResolvedValueOnce({ status: true });

	renderUser();

	expect(await screen.findByText("alice")).toBeTruthy();
	expect(screen.getByRole("combobox", { name: "Kieli" }).textContent).toBe(
		"Suomi"
	);
	await waitFor(() => {
		expect(screen.getByRole<HTMLInputElement>("switch").checked).toBe(true);
	});
	expect(mockCheckSubscription).toHaveBeenCalledWith(subscription);
});

test("Starts with notifications disabled when no subscription exists", async () => {
	const pushManager = { getSubscription: vi.fn().mockResolvedValue(null) };
	setServiceWorker(
		Promise.resolve({ pushManager } as unknown as ServiceWorkerRegistration)
	);

	renderUser();

	expect(await screen.findByText("alice")).toBeTruthy();
	expect((await findEnabledSwitch()).checked).toBe(false);
	expect(mockCheckSubscription).not.toHaveBeenCalled();
});

test("Enables notifications by creating and registering a subscription", async () => {
	const subscribePush = vi.fn().mockResolvedValue(subscription);
	const pushManager = {
		getSubscription: vi.fn().mockResolvedValue(null),
		subscribe: subscribePush
	};
	setServiceWorker(
		Promise.resolve({ pushManager } as unknown as ServiceWorkerRegistration)
	);
	mockSubscribe.mockResolvedValueOnce(undefined);
	renderUser();

	const toggle = await findEnabledSwitch();
	fireEvent.click(toggle);

	await waitFor(() => {
		expect(mockSubscribe).toHaveBeenCalledWith(subscription);
	});
	expect(subscribePush).toHaveBeenCalledWith({
		userVisibleOnly: true,
		applicationServerKey: "public-key"
	});
	await waitFor(() => {
		expect(screen.getByRole<HTMLInputElement>("switch").checked).toBe(true);
	});
});

test("Disables notifications and removes the existing subscription", async () => {
	const pushManager = {
		getSubscription: vi.fn().mockResolvedValue(subscription)
	};
	setServiceWorker(
		Promise.resolve({ pushManager } as unknown as ServiceWorkerRegistration)
	);
	mockCheckSubscription.mockResolvedValueOnce({ status: true });
	mockCancelSubscription.mockResolvedValueOnce(undefined);
	renderUser();

	const toggle = await findEnabledSwitch();
	expect(toggle.checked).toBe(true);
	fireEvent.click(toggle);

	await waitFor(() => {
		expect(mockUnsubscribe).toHaveBeenCalled();
	});
	expect(mockCancelSubscription).toHaveBeenCalledWith(subscription);
	await waitFor(() => {
		expect(screen.getByRole<HTMLInputElement>("switch").checked).toBe(
			false
		);
	});
});

test("Shows the user and an error when the subscription status cannot be loaded", async () => {
	setServiceWorker(Promise.reject(new Error("Service worker unavailable")));
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	renderUser();

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Ilmoitusten asettaminen ei onnistunut."
	);
	expect(screen.getByText("alice")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Kirjaudu ulos" })).toBeTruthy();
});

test("Shows the user and logout while the service worker is not ready", async () => {
	vi.useFakeTimers();
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	setServiceWorker(new Promise(() => undefined));
	renderUser();

	expect(screen.getByText("alice")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Kirjaudu ulos" })).toBeTruthy();
	expect(screen.getByRole<HTMLInputElement>("switch").disabled).toBe(true);

	await act(() => vi.advanceTimersByTimeAsync(10_000));
	vi.useRealTimers();
	expect(screen.getByRole("alert")).toBeTruthy();
});

test("Shows the user and logout without support for notifications", () => {
	vi.unstubAllGlobals();
	renderUser();

	expect(screen.getByText("alice")).toBeTruthy();
	expect(screen.getByText("Selain ei tue ilmoituksia.")).toBeTruthy();
	expect(screen.getByRole<HTMLInputElement>("switch").disabled).toBe(true);
	expect(screen.getByRole("button", { name: "Kirjaudu ulos" })).toBeTruthy();
});

test("Logout clears the user and token and disconnects the socket", async () => {
	const pushManager = { getSubscription: vi.fn().mockResolvedValue(null) };
	setServiceWorker(
		Promise.resolve({ pushManager } as unknown as ServiceWorkerRegistration)
	);
	const { setUser } = renderUser();

	fireEvent.click(
		await screen.findByRole("button", { name: "Kirjaudu ulos" })
	);

	expect(await screen.findByText("Login page")).toBeTruthy();
	expect(setUser).toHaveBeenCalledWith(null);
	expect(localStorage.getItem("jwt")).toBeNull();
	expect(mockDisconnect).toHaveBeenCalledOnce();
});

function chooseLanguage(name: string) {
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Kieli" }));
	fireEvent.click(screen.getByRole("option", { name }));
}

test("Changes the language of the user", async () => {
	vi.unstubAllGlobals();
	mockSetLocale.mockResolvedValueOnce(undefined);
	const { setUser } = renderUser();

	chooseLanguage("English");

	await waitFor(() => {
		expect(setUser).toHaveBeenCalledWith({ ...user, locale: "en" });
	});
	expect(mockSetLocale).toHaveBeenCalledWith("en");
	expect(screen.queryByRole("alert")).toBeNull();
});

test("Keeps the language when changing it fails", async () => {
	vi.unstubAllGlobals();
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockSetLocale.mockRejectedValueOnce(new Error("offline"));
	const { setUser } = renderUser();

	chooseLanguage("English");

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Kielen vaihtaminen epäonnistui."
	);
	expect(setUser).not.toHaveBeenCalled();
	expect(screen.getByRole("combobox", { name: "Kieli" }).textContent).toBe(
		"Suomi"
	);
});

const passwordLabels = [
	"Nykyinen salasana",
	"Uusi salasana",
	"Uusi salasana uudelleen"
];

function fillPasswords(...values: string[]) {
	values.forEach((value, index) => {
		fireEvent.change(screen.getByLabelText(passwordLabels[index] ?? ""), {
			target: { value }
		});
	});
}

const getSaveButton = () =>
	screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" });

test("Changes the password and stays logged in with the new token", async () => {
	vi.unstubAllGlobals();
	mockChangePassword.mockResolvedValueOnce("new-token");
	// The token must be stored before the socket connects again.
	mockConnect.mockImplementation(() => {
		expect(localStorage.getItem("jwt")).toBe("new-token");
	});
	renderUser();

	fillPasswords("current", "new password", "new password");
	fireEvent.click(getSaveButton());
	expect(mockDisconnect).toHaveBeenCalledOnce();

	expect((await screen.findByRole("status")).textContent).toContain(
		"Salasana vaihdettu."
	);
	expect(mockChangePassword).toHaveBeenCalledWith("current", "new password");
	expect(mockConnect).toHaveBeenCalledOnce();
	expect(localStorage.getItem("jwt")).toBe("new-token");
	expect(
		passwordLabels.map(
			(label) => screen.getByLabelText<HTMLInputElement>(label).value
		)
	).toEqual(["", "", ""]);
});

test.each([
	["", "new password", "new password"],
	["current", "short", "short"],
	["current", "new password", "other password"]
])("The passwords %j, %j and %j cannot be saved", (...values) => {
	vi.unstubAllGlobals();
	renderUser();
	fillPasswords(...values);
	expect(getSaveButton().disabled).toBe(true);
});

test.each([
	[new UserError("wrongPassword"), "Nykyinen salasana on väärin."],
	[
		new UserError("tooManyAttempts"),
		"Liian monta yritystä. Yritä myöhemmin uudelleen."
	],
	[new Error("offline"), "Salasanan vaihtaminen epäonnistui."]
])("Keeps the login when changing the password fails: %s", async (e, text) => {
	vi.unstubAllGlobals();
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockChangePassword.mockRejectedValueOnce(e);
	renderUser();

	fillPasswords("wrong", "new password", "new password");
	fireEvent.click(getSaveButton());

	expect((await screen.findByRole("alert")).textContent).toBe(text);
	expect(localStorage.getItem("jwt")).toBe("token");
	expect(mockConnect).toHaveBeenCalledOnce();
});
