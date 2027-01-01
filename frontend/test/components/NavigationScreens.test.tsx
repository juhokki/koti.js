import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Alarms from "../../src/components/alarms/Alarms";
import AssetView from "../../src/components/assets/AssetView";
import DeviceLayout from "../../src/components/devices/DeviceLayout";
import Home from "../../src/components/home/Home";
import { AlarmsContext } from "../../src/context/AlarmsContext";
import { AssetsContext } from "../../src/context/AssetsContext";
import { UserContext } from "../../src/context/UserContext";
import {
	UserRole,
	DeviceOnlineStatus,
	IntegrationType,
	DeviceType,
	MeasurementType,
	AlarmType
} from "../../../shared/constants";
import type {
	User,
	Asset,
	Device,
	Measurement,
	Alarm
} from "../../../shared/model";
import RequireAdmin from "../../src/components/common/RequireAdmin";
import { AppContext } from "../../src/context/AppContext";
import {
	ValuesContext,
	ValueContextEmitter
} from "../../src/context/ValuesContext";

const measurement: Measurement = {
	deviceId: "device-1",
	id: "temperature",
	name: "Temperature",
	type: MeasurementType.Number,
	unit: "C",
	icon: "thermostat",
	controllable: false,
	min: undefined,
	max: undefined,
	actions: [],
	alarms: [],
	schedules: [],
	disabled: false
};
const device: Device = {
	id: "device-1",
	integration: IntegrationType.ShellyIntegration,
	type: DeviceType.ShellyPlugS,
	name: "Living room",
	icon: "thermostat",
	measurements: [measurement],
	onlineStatus: DeviceOnlineStatus.ONLINE
};
const asset: Asset = {
	id: "root",
	name: "Home",
	icon: "home",
	links: [],
	deviceIds: [device.id],
	summary: null
};
const emptyAsset: Asset = {
	id: "empty-asset",
	name: "Empty asset",
	icon: "home",
	links: [],
	deviceIds: [],
	summary: null
};
const alarm: Alarm = {
	deviceId: device.id,
	deviceName: device.name,
	measurementId: measurement.id,
	measurementName: measurement.name,
	name: "High temperature",
	time: Date.now() - 60_000,
	type: AlarmType.Stale
};

const admin: User = { username: "admin", locale: "fi", role: UserRole.Admin };

afterEach(cleanup);

test("Alarms distinguishes loading, empty, and active alarm states", () => {
	const renderAlarms = (alarms: Alarm[] | null) => (
		<MemoryRouter>
			<AssetsContext.Provider
				value={{ assets: [asset], devices: [device] }}
			>
				<AlarmsContext.Provider value={{ alarms }}>
					<Alarms />
				</AlarmsContext.Provider>
			</AssetsContext.Provider>
		</MemoryRouter>
	);
	const { rerender } = render(renderAlarms(null));
	expect(document.querySelector(".loader")).toBeTruthy();

	rerender(renderAlarms([]));
	expect(screen.getByText("Ei aktiivisia hälytyksiä.")).toBeTruthy();

	rerender(renderAlarms([alarm]));
	expect(screen.getByText("High temperature")).toBeTruthy();
	expect(screen.getByText("Living room")).toBeTruthy();
	expect(screen.getByRole("columnheader", { name: "Alkanut" })).toBeTruthy();

	const initialWidth = window.innerWidth;
	Object.defineProperty(window, "innerWidth", {
		configurable: true,
		value: 800
	});
	fireEvent(window, new Event("resize"));

	expect(screen.queryByRole("columnheader", { name: "Alkanut" })).toBeNull();
	expect(
		document.querySelector("tbody tr")?.querySelectorAll("td")
	).toHaveLength(2);

	Object.defineProperty(window, "innerWidth", {
		configurable: true,
		value: initialWidth
	});
	fireEvent(window, new Event("resize"));
});

test("Alarms link directly to device details without an owning asset", async () => {
	render(
		<AssetsContext.Provider value={{ assets: [], devices: [device] }}>
			<AlarmsContext.Provider value={{ alarms: [alarm] }}>
				<MemoryRouter initialEntries={["/alarms"]}>
					<Routes>
						<Route path="/alarms" element={<Alarms />} />
						<Route
							path="/devices/:deviceId"
							element={<p>Device route</p>}
						/>
					</Routes>
				</MemoryRouter>
			</AlarmsContext.Provider>
		</AssetsContext.Provider>
	);

	fireEvent.click(screen.getByText("Living room"));
	expect(await screen.findByText("Device route")).toBeTruthy();
});

test("Home navigation exposes app sections and active alarm styling", () => {
	render(
		<UserContext.Provider value={{ user: admin, setUser: vi.fn() }}>
			<AlarmsContext.Provider value={{ alarms: [alarm] }}>
				<MemoryRouter initialEntries={["/"]}>
					<Routes>
						<Route path="/" element={<Home />} />
						<Route path="/assets/*" element={<p>Assets route</p>} />
						<Route
							path="/shoppinglist/*"
							element={<p>Shopping route</p>}
						/>
						<Route
							path="/recipes/*"
							element={<p>Recipes route</p>}
						/>
						<Route path="/alarms/*" element={<p>Alarms route</p>} />
						<Route path="/system/*" element={<p>System route</p>} />
					</Routes>
				</MemoryRouter>
			</AlarmsContext.Provider>
		</UserContext.Provider>
	);

	expect(screen.getByText("Hälytykset").closest("h3")?.className).toContain(
		"danger"
	);
	expect(
		screen.getByText("Järjestelmä").closest("h3")?.className
	).not.toContain("danger");
	fireEvent.click(screen.getByText("Kodinohjaus"));
	expect(screen.getByText("Assets route")).toBeTruthy();
});

test("Home links to the analytics for all users", () => {
	render(
		<UserContext.Provider
			value={{
				user: { ...admin, role: UserRole.User },
				setUser: vi.fn()
			}}
		>
			<AlarmsContext.Provider value={{ alarms: [] }}>
				<MemoryRouter initialEntries={["/"]}>
					<Routes>
						<Route path="/" element={<Home />} />
						<Route
							path="/analytics/*"
							element={<p>Analytics route</p>}
						/>
					</Routes>
				</MemoryRouter>
			</AlarmsContext.Provider>
		</UserContext.Provider>
	);

	expect(screen.queryByText("Järjestelmä")).toBeNull();
	fireEvent.click(screen.getByText("Analytiikka"));
	expect(screen.getByText("Analytics route")).toBeTruthy();
});

test("Home marks the system when an integration has failed to start", () => {
	render(
		<UserContext.Provider value={{ user: admin, setUser: vi.fn() }}>
			<AppContext.Provider
				value={{
					connected: true,
					failedIntegrations: ["ShellyIntegration"]
				}}
			>
				<AlarmsContext.Provider value={{ alarms: [] }}>
					<MemoryRouter initialEntries={["/"]}>
						<Routes>
							<Route path="/" element={<Home />} />
							<Route
								path="/system/*"
								element={<p>System route</p>}
							/>
						</Routes>
					</MemoryRouter>
				</AlarmsContext.Provider>
			</AppContext.Provider>
		</UserContext.Provider>
	);

	expect(screen.getByText("Järjestelmä").closest("h3")?.className).toContain(
		"danger"
	);
	expect(
		screen.getByText("Hälytykset").closest("h3")?.className
	).not.toContain("danger");
	fireEvent.click(screen.getByText("Järjestelmä"));
	expect(screen.getByText("System route")).toBeTruthy();
});

test("The asset wildcard route renders root and navigates through its links", async () => {
	const rootAsset: Asset = { ...asset, links: ["child-1"], deviceIds: [] };
	const childAsset: Asset = {
		...emptyAsset,
		id: "child-1",
		name: "Child asset"
	};

	render(
		<AssetsContext.Provider
			value={{
				assets: [emptyAsset, rootAsset, childAsset],
				devices: [device]
			}}
		>
			<MemoryRouter initialEntries={["/assets"]}>
				<Routes>
					<Route path="/assets/*" element={<AssetView />} />
				</Routes>
			</MemoryRouter>
		</AssetsContext.Provider>
	);

	expect(screen.getByText("Home")).toBeTruthy();
	expect(screen.queryByText("Empty asset")).toBeNull();
	fireEvent.click(screen.getByText("Child asset"));
	expect(await screen.findByText("Child asset")).toBeTruthy();
});

test("Asset views do not interpret invalid asset paths as embedded device routes", () => {
	render(
		<AssetsContext.Provider value={{ assets: [asset], devices: [device] }}>
			<MemoryRouter initialEntries={["/assets/device-1/history"]}>
				<Routes>
					<Route path="/assets/*" element={<AssetView />} />
				</Routes>
			</MemoryRouter>
		</AssetsContext.Provider>
	);
	expect(screen.getByText("Kohdetta ei löytynyt.")).toBeTruthy();
});

test("Asset details omits devices without measurements", () => {
	const assetWithEmptyDevice = {
		...asset,
		deviceIds: ["empty-device", device.id]
	};
	const values = new ValueContextEmitter();
	values.set("device-1-temperature", {
		deviceId: device.id,
		measurementId: measurement.id,
		value: 22,
		time: Date.now()
	});
	render(
		<ValuesContext.Provider value={{ values }}>
			<AssetsContext.Provider
				value={{
					assets: [assetWithEmptyDevice],
					devices: [
						{ ...device, id: "empty-device", measurements: [] },
						device
					]
				}}
			>
				<MemoryRouter initialEntries={["/assets"]}>
					<Routes>
						<Route path="/assets/*" element={<AssetView />} />
					</Routes>
				</MemoryRouter>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);

	expect(screen.getByText("Home")).toBeTruthy();
	expect(screen.getByText("Living room")).toBeTruthy();
	expect(screen.getByText("22 C")).toBeTruthy();
	expect(screen.getAllByText("Living room")).toHaveLength(1);
});

test("Asset details renders regular device cards and all measurements", () => {
	const otherMeasurement: Measurement = {
		...measurement,
		id: "humidity",
		name: "Humidity",
		unit: "%"
	};
	const filteredDevice = {
		...device,
		measurements: [measurement, otherMeasurement]
	};
	const otherDevice = {
		...device,
		id: "device-2",
		name: "Kitchen",
		measurements: [otherMeasurement]
	};
	const regularAsset: Asset = {
		...asset,
		deviceIds: [filteredDevice.id, otherDevice.id]
	};
	const values = new ValueContextEmitter();
	values.set("device-1-temperature", {
		deviceId: device.id,
		measurementId: measurement.id,
		value: 22,
		time: Date.now()
	});
	values.set("device-1-humidity", {
		deviceId: device.id,
		measurementId: otherMeasurement.id,
		value: 45,
		time: Date.now()
	});
	values.set("device-2-humidity", {
		deviceId: otherDevice.id,
		measurementId: otherMeasurement.id,
		value: 45,
		time: Date.now()
	});

	render(
		<ValuesContext.Provider value={{ values }}>
			<AssetsContext.Provider
				value={{
					assets: [regularAsset],
					devices: [filteredDevice, otherDevice]
				}}
			>
				<MemoryRouter initialEntries={["/assets"]}>
					<Routes>
						<Route path="/assets/*" element={<AssetView />} />
					</Routes>
				</MemoryRouter>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);

	expect(screen.getByText("Living room")).toBeTruthy();
	expect(screen.getByText("Kitchen")).toBeTruthy();
	expect(screen.getByText("Temperature")).toBeTruthy();
	expect(screen.getAllByText("Humidity")).toHaveLength(2);
	expect(screen.getAllByText("45 %")).toHaveLength(2);
	expect(document.querySelectorAll(".grid-item")).toHaveLength(2);
});

test("Summary renders selected readings beside regular device cards", () => {
	const otherMeasurement = {
		...measurement,
		deviceId: "device-2",
		id: "humidity",
		name: "Humidity",
		unit: "%"
	};
	const otherDevice = {
		...device,
		id: "device-2",
		name: "Kitchen",
		measurements: [otherMeasurement]
	};
	const summaryAsset: Asset = {
		...asset,
		deviceIds: [device.id],
		summary: {
			devices: [
				{
					deviceId: otherDevice.id,
					displayName: "Kitchenette",
					measurementIds: [otherMeasurement.id]
				}
			]
		}
	};
	const values = new ValueContextEmitter();
	values.set("device-1-temperature", {
		deviceId: device.id,
		measurementId: measurement.id,
		value: 22,
		time: Date.now()
	});
	values.set("device-2-humidity", {
		deviceId: otherDevice.id,
		measurementId: otherMeasurement.id,
		value: 45,
		time: Date.now()
	});

	render(
		<ValuesContext.Provider value={{ values }}>
			<AssetsContext.Provider
				value={{
					assets: [summaryAsset],
					devices: [device, otherDevice]
				}}
			>
				<MemoryRouter initialEntries={["/assets"]}>
					<Routes>
						<Route path="/assets/*" element={<AssetView />} />
					</Routes>
				</MemoryRouter>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);

	expect(screen.getByRole("columnheader", { name: "Kohde" })).toBeTruthy();
	expect(screen.getByRole("columnheader", { name: "Arvo" })).toBeTruthy();
	expect(screen.getByText("Living room")).toBeTruthy();
	expect(screen.getByText("Kitchenette")).toBeTruthy();
	expect(screen.getByText("22 C")).toBeTruthy();
	expect(screen.getByText("45 %")).toBeTruthy();
	const summaryGridItem = document.querySelector(".grid-item");
	expect(summaryGridItem?.classList.contains("full-width")).toBe(false);
	expect(summaryGridItem?.querySelectorAll("thead th")).toHaveLength(2);
	expect(
		summaryGridItem?.querySelector("tbody tr")?.querySelectorAll("th, td")
	).toHaveLength(2);
	expect(document.querySelectorAll(".grid-item")).toHaveLength(2);
});
test("Asset details renders linked assets as navigation boxes", async () => {
	const parent: Asset = { ...asset, links: ["child-1"], deviceIds: [] };
	const child: Asset = {
		...emptyAsset,
		id: "child-1",
		name: "Child asset",
		deviceIds: [device.id]
	};
	render(
		<ValuesContext.Provider value={{ values: new ValueContextEmitter() }}>
			<AssetsContext.Provider
				value={{ assets: [parent, child], devices: [device] }}
			>
				<MemoryRouter initialEntries={["/assets"]}>
					<Routes>
						<Route path="/assets/*" element={<AssetView />} />
					</Routes>
				</MemoryRouter>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);

	fireEvent.click(screen.getByText("Child asset"));
	expect(await screen.findByText("Living room")).toBeTruthy();
	expect(
		screen.queryByText("Child asset", { selector: "h3 span" })
	).toBeNull();
});

test("Only admins can open the system UI", () => {
	const renderSystem = (path: string, user: User | null) => {
		cleanup();
		render(
			<UserContext.Provider value={{ user, setUser: vi.fn() }}>
				<AlarmsContext.Provider value={{ alarms: [] }}>
					<MemoryRouter initialEntries={[path]}>
						<Routes>
							<Route path="/" element={<Home />} />
							<Route element={<RequireAdmin />}>
								<Route
									path="/system/logs"
									element={<p>Logs route</p>}
								/>
							</Route>
						</Routes>
					</MemoryRouter>
				</AlarmsContext.Provider>
			</UserContext.Provider>
		);
	};

	renderSystem("/system/logs", { ...admin, role: UserRole.User });
	expect(screen.queryByText("Logs route")).toBeNull();
	expect(screen.getByText("Kodinohjaus")).toBeTruthy();
	expect(screen.queryByText("Järjestelmä")).toBeNull();

	// The user is not known until the socket has connected.
	renderSystem("/system/logs", null);
	expect(document.querySelector(".loader")).toBeTruthy();
	expect(screen.queryByText("Logs route")).toBeNull();

	renderSystem("/system/logs", admin);
	expect(screen.getByText("Logs route")).toBeTruthy();
});

test("A device opened directly goes back to the assets for other users", () => {
	render(
		<UserContext.Provider
			value={{
				user: { ...admin, role: UserRole.User },
				setUser: vi.fn()
			}}
		>
			<AssetsContext.Provider value={{ assets: [], devices: [] }}>
				<MemoryRouter initialEntries={["/devices/missing"]}>
					<Routes>
						<Route
							path="/devices/:deviceId"
							element={<DeviceLayout />}
						/>
						<Route path="/assets" element={<p>Assets route</p>} />
					</Routes>
				</MemoryRouter>
			</AssetsContext.Provider>
		</UserContext.Provider>
	);

	fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));
	expect(screen.getByText("Assets route")).toBeTruthy();
});
