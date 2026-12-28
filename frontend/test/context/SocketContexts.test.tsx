import { useContext, useState } from "react";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import i18next from "../../src/i18n";
import * as Messages from "../../src/constants/Messages";
import { STATUS_OK } from "../../src/constants/HTTPStatus";
import {
	AlarmsContext,
	AlarmsContextProvider
} from "../../src/context/AlarmsContext";
import { AppContext, AppContextProvider } from "../../src/context/AppContext";
import {
	AssetsContext,
	AssetsContextProvider
} from "../../src/context/AssetsContext";
import {
	ShoppingListContext,
	ShoppingListContextProvider
} from "../../src/context/ShoppingListContext";
import {
	UserContext,
	UserContextProvider
} from "../../src/context/UserContext";
import {
	AlarmType,
	IntegrationType,
	DeviceType,
	DeviceOnlineStatus,
	UserRole
} from "../../../shared/constants";
import type {
	Alarm,
	Asset,
	Device,
	ShoppingList,
	User
} from "../../../shared/model";
import RestartScreen from "../../src/components/common/RestartScreen";

const mockSocketOn = vi.hoisted(() => vi.fn());
const mockSocketOff = vi.hoisted(() => vi.fn());
const mockSocketEmit = vi.hoisted(() => vi.fn());

vi.mock("../../src/socket", () => ({
	default: {
		on: mockSocketOn,
		off: mockSocketOff,
		emit: mockSocketEmit
	}
}));

const handlers = new Map<string, (...args: unknown[]) => void>();
const user: User = { username: "alice", locale: "fi", role: UserRole.User };
const device: Device = {
	id: "unassigned",
	name: "Unassigned",
	icon: "sensors",
	integration: IntegrationType.RestApiIntegration,
	type: DeviceType.RuuviTag,
	onlineStatus: DeviceOnlineStatus.UNKNOWN,
	measurements: []
};
const asset: Asset = {
	id: "root",
	name: "Home",
	icon: "home",
	links: [],
	deviceIds: [],
	summary: null
};
const alarm: Alarm = {
	deviceId: "heater",
	deviceName: "Heater",
	measurementId: "temperature",
	measurementName: "Temperature",
	name: "Too warm",
	time: 10,
	type: AlarmType.ValueUpperLimit
};
const sampleShoppingList: ShoppingList = {
	update: "now",
	items: [{ id: "milk", text: "Milk", crossed: false }]
};

function ContextConsumer() {
	const { connected, failedIntegrations } = useContext(AppContext);
	const { user } = useContext(UserContext);
	const { assets, devices, loading } = useContext(AssetsContext);
	const { alarms } = useContext(AlarmsContext);
	const { shoppingList, setShoppingList } = useContext(ShoppingListContext);
	const [saveResult, setSaveResult] = useState("");

	return (
		<div>
			<span data-testid="devices">
				{devices.map((device) => device.name).join(",")}
			</span>
			<span data-testid="assets-loading">{String(loading)}</span>
			<span data-testid="connected">{String(connected)}</span>
			<span data-testid="failed-integrations">
				{failedIntegrations?.join(",")}
			</span>
			<span data-testid="user">{user?.username ?? "none"}</span>
			<span data-testid="assets">
				{assets.map((item) => item.name).join(",")}
			</span>
			<span data-testid="alarms">
				{alarms?.map((item) => item.name).join(",") ?? "none"}
			</span>
			<span data-testid="shopping-list">
				{shoppingList?.items.map((item) => item.text).join(",") ??
					"none"}
			</span>
			<span data-testid="save-result">{saveResult}</span>
			<button
				onClick={() => {
					setShoppingList(sampleShoppingList, (error) => {
						setSaveResult(error ? error.message : "saved");
					});
				}}
			>
				Save
			</button>
		</div>
	);
}

function renderProviders() {
	return render(
		<AppContextProvider>
			<UserContextProvider>
				<AssetsContextProvider>
					<AlarmsContextProvider>
						<ShoppingListContextProvider>
							<ContextConsumer />
						</ShoppingListContextProvider>
					</AlarmsContextProvider>
				</AssetsContextProvider>
			</UserContextProvider>
		</AppContextProvider>
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	handlers.clear();
});

test("Receives connection, user, asset, alarm, and shopping-list socket events", () => {
	mockSocketOn.mockImplementation(
		(event: string, callback: (...args: unknown[]) => void) => {
			handlers.set(event, callback);
		}
	);
	const { unmount } = renderProviders();

	expect(screen.getByTestId("connected").textContent).toBe("false");
	expect(screen.getByTestId("user").textContent).toBe("none");
	expect(screen.getByTestId("assets-loading").textContent).toBe("true");
	act(() => {
		handlers.get(Messages.CONNECT)?.();
	});
	act(() => {
		handlers.get(Messages.USER)?.(user);
	});
	act(() => {
		handlers.get(Messages.FAILED_INTEGRATIONS)?.(["ShellyIntegration"]);
	});
	expect(screen.getByTestId("failed-integrations").textContent).toBe(
		"ShellyIntegration"
	);
	act(() => {
		handlers.get(Messages.ASSETS)?.([asset]);
	});
	expect(screen.getByTestId("assets-loading").textContent).toBe("true");
	act(() => {
		handlers.get(Messages.DEVICES)?.([device]);
	});
	expect(screen.getByTestId("devices").textContent).toBe("Unassigned");
	expect(screen.getByTestId("assets-loading").textContent).toBe("false");
	act(() => {
		handlers.get(Messages.ALARMS)?.([alarm]);
	});
	act(() => {
		handlers.get(Messages.SHOPPINGLIST)?.(sampleShoppingList);
	});

	expect(screen.getByTestId("connected").textContent).toBe("true");
	expect(screen.getByTestId("user").textContent).toBe("alice");
	expect(screen.getByTestId("assets").textContent).toBe("Home");
	expect(screen.getByTestId("alarms").textContent).toBe("Too warm");
	expect(screen.getByTestId("shopping-list").textContent).toBe("Milk");

	act(() => {
		handlers.get(Messages.DISCONNECT)?.();
	});
	expect(screen.getByTestId("connected").textContent).toBe("false");
	unmount();

	expect(mockSocketOff).toHaveBeenCalledWith(Messages.CONNECT);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.DISCONNECT);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.FAILED_INTEGRATIONS);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.USER);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.ASSETS);
	expect(mockSocketOff).toHaveBeenCalledWith(
		Messages.DEVICES,
		expect.any(Function)
	);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.ALARMS);
	expect(mockSocketOff).toHaveBeenCalledWith(Messages.SHOPPINGLIST);
});

test("Reports shopping-list socket acknowledgement success and failure", () => {
	mockSocketOn.mockImplementation(
		(event: string, callback: (...args: unknown[]) => void) => {
			handlers.set(event, callback);
		}
	);
	renderProviders();
	fireEvent.click(screen.getByRole("button", { name: "Save" }));

	expect(mockSocketEmit).toHaveBeenCalledWith(
		Messages.SHOPPINGLIST,
		sampleShoppingList,
		expect.any(Function)
	);
	const callback = mockSocketEmit.mock.calls[0]?.[2] as (
		status: number
	) => void;
	act(() => {
		callback(STATUS_OK);
	});
	expect(screen.getByTestId("save-result").textContent).toBe("saved");
	act(() => {
		callback(500);
	});
	expect(screen.getByTestId("save-result").textContent).toBe(
		"Failed to update shopping list"
	);
});

function RestartConsumer() {
	const { restarting, expectRestart } = useContext(AssetsContext);
	const [accepted, setAccepted] = useState<(() => void) | null>(null);
	return (
		<div>
			<RestartScreen />
			<span data-testid="restarting">{String(restarting)}</span>
			<button
				onClick={() => {
					const restart = expectRestart?.();
					setAccepted(() => restart ?? null);
				}}
			>
				Send
			</button>
			<button onClick={() => accepted?.()}>Accept</button>
		</div>
	);
}

function renderRestart() {
	mockSocketOn.mockImplementation(
		(event: string, callback: (...args: unknown[]) => void) => {
			handlers.set(event, callback);
		}
	);
	render(
		<AppContextProvider>
			<AssetsContextProvider>
				<RestartConsumer />
			</AssetsContextProvider>
		</AppContextProvider>
	);
	const emit = (event: string, ...args: unknown[]) => {
		act(() => {
			handlers.get(event)?.(...args);
		});
	};
	emit(Messages.CONNECT);
	emit(Messages.ASSETS, [asset]);
	return emit;
}

const restarting = () => screen.getByTestId("restarting").textContent;

test("Shows the restart screen from an accepted save until the assets are received after reconnecting", () => {
	const emit = renderRestart();

	fireEvent.click(screen.getByRole("button", { name: "Send" }));
	expect(restarting()).toBe("false");
	fireEvent.click(screen.getByRole("button", { name: "Accept" }));
	expect(restarting()).toBe("true");
	expect(screen.getByRole("status").textContent).toBe(
		"Tallennettu. Palvelin käynnistyy uudelleen."
	);
	// Assets received before the restart do not end it.
	emit(Messages.ASSETS, [asset]);
	expect(restarting()).toBe("true");
	emit(Messages.DISCONNECT);
	emit(Messages.CONNECT);
	expect(restarting()).toBe("true");
	emit(Messages.ASSETS, [asset]);
	expect(restarting()).toBe("false");
	expect(screen.queryByRole("status")).toBeNull();
});

test("A restart that disconnects before the save is accepted is still waited for", () => {
	const emit = renderRestart();

	fireEvent.click(screen.getByRole("button", { name: "Send" }));
	emit(Messages.DISCONNECT);
	fireEvent.click(screen.getByRole("button", { name: "Accept" }));
	expect(restarting()).toBe("true");
	emit(Messages.CONNECT);
	emit(Messages.ASSETS, [asset]);
	expect(restarting()).toBe("false");
});

test("No restart screen is shown when the server is back before the save is accepted", () => {
	const emit = renderRestart();

	fireEvent.click(screen.getByRole("button", { name: "Send" }));
	emit(Messages.DISCONNECT);
	emit(Messages.CONNECT);
	emit(Messages.ASSETS, [asset]);
	fireEvent.click(screen.getByRole("button", { name: "Accept" }));
	expect(restarting()).toBe("false");
});

test("The language follows the received user", () => {
	mockSocketOn.mockImplementation(
		(event: string, callback: (...args: unknown[]) => void) => {
			handlers.set(event, callback);
		}
	);
	renderProviders();

	act(() => {
		handlers.get(Messages.USER)?.({ ...user, locale: "en" });
	});

	expect(i18next.language).toBe("en");
	expect(localStorage.getItem("locale")).toBe("en");
	localStorage.clear();
});
