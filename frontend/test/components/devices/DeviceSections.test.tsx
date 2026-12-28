import {
	fireEvent,
	render,
	screen,
	cleanup,
	within
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import DeviceActions from "../../../src/components/devices/DeviceActions";
import DeviceAlarms from "../../../src/components/devices/DeviceAlarms";
import DeviceSchedules from "../../../src/components/devices/DeviceSchedules";
import DeviceAssets from "../../../src/components/devices/DeviceAssets";
import DeviceLayout from "../../../src/components/devices/DeviceLayout";
import DeviceActionScript from "../../../src/components/devices/DeviceActionScript";
import DeviceCard from "../../../src/components/devices/DeviceCard";
import { AlarmsContext } from "../../../src/context/AlarmsContext";
import { AssetsContext } from "../../../src/context/AssetsContext";
import {
	ValuesContext,
	ValueContextEmitter
} from "../../../src/context/ValuesContext";
import {
	ActionTrigger,
	DeviceOnlineStatus,
	IntegrationType,
	DeviceType,
	MeasurementType,
	ScheduleType,
	AlarmType
} from "../../../../shared/constants";
import type {
	Asset,
	Device,
	Measurement,
	Alarm
} from "../../../../shared/model";

const mockExecuteAction = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/ActionsApi", () => ({
	default: { executeAction: mockExecuteAction }
}));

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
	actions: [{ name: "Notify", trigger: ActionTrigger.OnChange, script: "" }],
	alarms: [
		{ name: "High temperature", type: AlarmType.ValueUpperLimit, limit: 30 }
	],
	schedules: [
		{
			name: "Morning",
			type: ScheduleType.Cron,
			options: { expression: "0 8 * * *" },
			value: 20
		},
		{
			name: "Evening",
			type: ScheduleType.Suncalc,
			options: { lat: 60.17, lng: 24.94, property: "sunset" },
			value: 10
		}
	],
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

const activeAlarm: Alarm = {
	deviceId: device.id,
	deviceName: device.name,
	measurementId: measurement.id,
	measurementName: measurement.name,
	name: "High temperature",
	time: Date.now() - 60_000,
	type: AlarmType.ValueUpperLimit
};

function renderDeviceRoute(
	path: string,
	component: ReactNode,
	alarms: Alarm[] = [],
	currentDevice: Device = device,
	assets: Asset[] = []
) {
	const values = new ValueContextEmitter();
	values.set("device-1-temperature", {
		deviceId: "device-1",
		measurementId: "temperature",
		value: 22,
		time: Date.now()
	});
	return render(
		<ValuesContext.Provider value={{ values }}>
			<AssetsContext.Provider
				value={{ assets, devices: [currentDevice] }}
			>
				<AlarmsContext.Provider value={{ alarms }}>
					<MemoryRouter initialEntries={[path]}>
						{component}
					</MemoryRouter>
				</AlarmsContext.Provider>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);
}

afterEach(cleanup);

test("Device actions show configured actions and the empty state", () => {
	renderDeviceRoute(
		"/devices/device-1/actions",
		<Routes>
			<Route
				path="/devices/:deviceId/:section?"
				element={<DeviceActions />}
			/>
		</Routes>
	);

	expect(screen.getByRole("heading", { name: "Notify" })).toBeTruthy();
	expect(
		screen.getByRole("row", { name: "Mittaus Temperature" })
	).toBeTruthy();
	expect(screen.getByText("Arvon muuttuessa")).toBeTruthy();
});

test("Action script view shows the script and the execution result", async () => {
	mockExecuteAction.mockResolvedValueOnce({ ok: false, error: "boom" });
	mockExecuteAction.mockResolvedValueOnce({ ok: true });

	renderDeviceRoute(
		"/devices/device-1/actions",
		<Routes>
			<Route path="/devices/:deviceId" element={<DeviceLayout />}>
				<Route path="actions" element={<DeviceActions />} />
				<Route path="script" element={<DeviceActionScript />} />
			</Route>
		</Routes>
	);

	fireEvent.click(screen.getByText("Näytä"));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"Living room"
	);
	expect(screen.getByRole("heading", { name: "Notify" })).toBeTruthy();
	fireEvent.click(screen.getByText("Suorita nyt"));

	expect((await screen.findByText("boom")).className).toBe("message error");
	expect(mockExecuteAction).toHaveBeenCalledWith(
		"device-1",
		"temperature",
		"Notify",
		"onChange"
	);

	fireEvent.click(screen.getByText("Suorita nyt"));

	expect(await screen.findByText("OK")).toBeTruthy();

	fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));

	expect(screen.getByText("Arvon muuttuessa")).toBeTruthy();
});

test("Device alarms distinguish active alarms from clear alarms", () => {
	renderDeviceRoute(
		"/devices/device-1/alarms",
		<Routes>
			<Route
				path="/devices/:deviceId/:section?"
				element={<DeviceAlarms />}
			/>
		</Routes>,
		[activeAlarm]
	);

	expect(screen.getByRole("heading", { name: "Hälytykset" })).toBeTruthy();
	expect(screen.getByText("High temperature")).toBeTruthy();
	expect(screen.getByText("Mittaus").className).toContain(
		"hide-on-small-screen"
	);
	expect(screen.getByText("Temperature")).toBeTruthy();
	expect(screen.getByText("Tyyppi").className).toContain(
		"hide-on-small-screen"
	);
	expect(screen.getByText("Yläraja")).toBeTruthy();
	expect(screen.getByText("Raja-arvo")).toBeTruthy();
	expect(screen.getByText("30")).toBeTruthy();
	expect(screen.getByText("Alkanut 1 minuutti sitten")).toBeTruthy();
});

test("Device alarms of the same type are told apart by name", () => {
	const twoAlarms: Device = {
		...device,
		measurements: [
			{
				...measurement,
				alarms: [
					...measurement.alarms,
					{
						name: "Too hot",
						type: AlarmType.ValueUpperLimit,
						limit: 50
					}
				]
			}
		]
	};
	renderDeviceRoute(
		"/devices/device-1/alarms",
		<Routes>
			<Route
				path="/devices/:deviceId/alarms"
				element={<DeviceAlarms />}
			/>
		</Routes>,
		[activeAlarm],
		twoAlarms
	);

	expect(
		within(screen.getByRole("row", { name: /High temperature/ })).getByText(
			/Alkanut/
		)
	).toBeTruthy();
	expect(
		within(screen.getByRole("row", { name: /Too hot/ })).getByText("OK")
	).toBeTruthy();
});

test("Device schedules show configured times and empty state", () => {
	renderDeviceRoute(
		"/devices/device-1/schedules",
		<Routes>
			<Route
				path="/devices/:deviceId/:section?"
				element={<DeviceSchedules />}
			/>
		</Routes>
	);

	expect(screen.getByRole("heading", { name: "Ajastukset" })).toBeTruthy();
	expect(screen.getByText("Morning")).toBeTruthy();
	expect(screen.getAllByText("Temperature")).toHaveLength(2);
	expect(screen.getByText("0 8 * * *")).toBeTruthy();
	expect(screen.getByText("Arvo").className).toContain(
		"hide-on-small-screen"
	);
	expect(screen.getByText("20").className).toContain("hide-on-small-screen");
	expect(screen.getByText("Evening")).toBeTruthy();
	expect(screen.getByText("sunset")).toBeTruthy();
	expect(screen.getByText("10").className).toContain("hide-on-small-screen");
});

test("Device summary renders values and navigates to history", async () => {
	renderDeviceRoute(
		"/assets",
		<Routes>
			<Route path="/assets" element={<DeviceCard device={device} />} />
			<Route
				path="/devices/:deviceId/history"
				element={<p>History view</p>}
			/>
		</Routes>
	);

	expect(screen.getByText("22 C")).toBeTruthy();
	expect(screen.getByText("Toiminnot")).toBeTruthy();
	expect(screen.getByText("Hälytykset")).toBeTruthy();
	expect(screen.getByText("Ajastukset")).toBeTruthy();
	fireEvent.click(screen.getByText("Living room"));
	expect(await screen.findByText("History view")).toBeTruthy();
});

function LocationView() {
	const location = useLocation();
	return <p>{`${location.pathname}${location.search}`}</p>;
}

test("Device card opens history from its history row and keeps the return path", () => {
	renderDeviceRoute(
		"/assets/rooms",
		<Routes>
			<Route
				path="/assets/rooms"
				element={<DeviceCard device={device} />}
			/>
			<Route
				path="/devices/:deviceId/history"
				element={<LocationView />}
			/>
		</Routes>
	);

	const historyRow = screen.getByRole("row", { name: /Historia/ });
	fireEvent.click(within(historyRow).getByRole("button"));
	expect(
		screen.getByText("/devices/device-1/history?returnTo=%2Fassets%2Frooms")
	).toBeTruthy();
});

test("Device sections show their empty messages when nothing is configured", () => {
	const emptyDevice = { ...device, measurements: [] };
	const routes = (
		<Routes>
			<Route path="/devices/:deviceId" element={<DeviceLayout />}>
				<Route path="actions" element={<DeviceActions />} />
				<Route path="alarms" element={<DeviceAlarms />} />
				<Route path="schedules" element={<DeviceSchedules />} />
			</Route>
		</Routes>
	);
	renderDeviceRoute("/devices/device-1/actions", routes, [], emptyDevice);
	expect(screen.getByText("Ei toimintoja.")).toBeTruthy();

	cleanup();
	renderDeviceRoute("/devices/device-1/alarms", routes, [], emptyDevice);
	expect(screen.getByText("Ei hälytyksiä.")).toBeTruthy();

	cleanup();
	renderDeviceRoute("/devices/device-1/schedules", routes, [], emptyDevice);
	expect(screen.getByText("Ei ajastuksia.")).toBeTruthy();
});

const assets: Asset[] = [
	{
		id: "root",
		name: "Koti",
		icon: "home",
		links: ["room"],
		deviceIds: [],
		summary: null
	},
	{
		id: "room",
		name: "Olohuone",
		icon: "weekend",
		links: [],
		deviceIds: ["device-1"],
		summary: null
	},
	{
		id: "summary",
		name: "Yhteenveto",
		icon: "dashboard",
		links: [],
		deviceIds: [],
		summary: {
			devices: [
				{
					deviceId: "device-1",
					displayName: "Living",
					measurementIds: ["temperature"]
				}
			]
		}
	},
	{
		id: "other",
		name: "Sauna",
		icon: "hot_tub",
		links: [],
		deviceIds: ["device-2"],
		summary: null
	}
];

test("Device assets list the assets that show the device and open them", () => {
	renderDeviceRoute(
		"/devices/device-1/assets",
		<Routes>
			<Route
				path="/devices/:deviceId/assets"
				element={<DeviceAssets />}
			/>
			<Route path="/assets/*" element={<LocationView />} />
		</Routes>,
		[],
		device,
		assets
	);

	expect(screen.getByRole("heading", { name: "Kohteet" })).toBeTruthy();
	expect(screen.getByText("Olohuone")).toBeTruthy();
	expect(screen.getByText("Yhteenveto")).toBeTruthy();
	expect(screen.queryByText("Koti")).toBeNull();
	expect(screen.queryByText("Sauna")).toBeNull();
	// The summary asset is not linked from the root, so it cannot be opened.
	expect(
		screen.queryByRole("button", { name: "Avaa kohde Yhteenveto" })
	).toBeNull();

	fireEvent.click(
		screen.getByRole("button", { name: "Avaa kohde Olohuone" })
	);
	expect(screen.getByText("/assets/room")).toBeTruthy();
});

test("Device assets show an empty message when no asset has the device", () => {
	renderDeviceRoute(
		"/devices/device-1/assets",
		<Routes>
			<Route
				path="/devices/:deviceId/assets"
				element={<DeviceAssets />}
			/>
		</Routes>,
		[],
		device,
		assets.filter((asset) => asset.id === "other")
	);

	expect(screen.getByText("Laite ei ole missään kohteessa.")).toBeTruthy();
});

test("Device card opens the device assets only when the device has assets", () => {
	const routes = (
		<Routes>
			<Route path="/" element={<DeviceCard device={device} />} />
			<Route
				path="/devices/:deviceId/assets"
				element={<LocationView />}
			/>
		</Routes>
	);
	renderDeviceRoute("/", routes);
	expect(screen.queryByRole("row", { name: /Kohteet/ })).toBeNull();

	cleanup();
	renderDeviceRoute("/", routes, [], device, assets);
	const assetsRow = screen.getByRole("row", { name: /Kohteet/ });
	fireEvent.click(within(assetsRow).getByRole("button"));
	expect(screen.getByText("/devices/device-1/assets")).toBeTruthy();
});
