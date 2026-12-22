import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Integration from "../../../src/components/system/Integration";
import Logs from "../../../src/components/system/Logs";
import Service from "../../../src/components/system/Service";
import System from "../../../src/components/system/System";
import AssetManagement, {
	orderAssets
} from "../../../src/components/system/AssetManagement";
import AssetEdit from "../../../src/components/system/AssetEdit";
import AssetSelection from "../../../src/components/system/AssetSelection";
import AssetDelete from "../../../src/components/system/AssetDelete";
import AssetSummarySelection, {
	summaryFrom
} from "../../../src/components/system/AssetSummarySelection";
import { idFromName } from "../../../src/components/system/ids";
import DeviceDelete from "../../../src/components/system/DeviceDelete";
import DeviceManagement from "../../../src/components/system/DeviceManagement";
import DeviceEdit from "../../../src/components/system/DeviceEdit";
import MeasurementEdit from "../../../src/components/system/MeasurementEdit";
import MeasurementDelete from "../../../src/components/system/MeasurementDelete";
import DeviceLayout from "../../../src/components/devices/DeviceLayout";
import DeviceView from "../../../src/components/devices/DeviceView";
import DeviceAlarms from "../../../src/components/devices/DeviceAlarms";
import DeviceActions from "../../../src/components/devices/DeviceActions";
import DeviceSchedules from "../../../src/components/devices/DeviceSchedules";
import AssetView from "../../../src/components/assets/AssetView";
import { AssetsContext } from "../../../src/context/AssetsContext";
import { AlarmsContext } from "../../../src/context/AlarmsContext";
import {
	ValuesContext,
	ValueContextEmitter
} from "../../../src/context/ValuesContext";
import {
	DeviceType,
	DeviceOnlineStatus,
	MeasurementType,
	ActionTrigger,
	ScheduleType,
	type Asset,
	type Device
} from "../../../src/interface/Asset";
import { AlarmType } from "../../../src/interface/Alarm";

const mockGetSystemStats = vi.hoisted(() => vi.fn());
const mockGetIntegration = vi.hoisted(() => vi.fn());
const mockGetService = vi.hoisted(() => vi.fn());
const mockGetLogs = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/SystemApi", () => ({
	default: {
		getSystemStats: mockGetSystemStats,
		getIntegration: mockGetIntegration,
		getService: mockGetService
	}
}));

vi.mock("../../../src/api/LogsApi", () => ({
	default: {
		getLogs: mockGetLogs
	}
}));

const systemStats = {
	uptime: 90061,
	disk: { size: 1_000_000, free: 500_000 },
	integrations: ["ShellyIntegration"],
	services: ["DataService"]
};

const managementDevice: Device = {
	id: "standalone",
	name: "Standalone sensor",
	icon: "sensors",
	type: DeviceType.RestApiIntegration,
	onlineStatus: DeviceOnlineStatus.ONLINE,
	measurements: [
		{
			deviceId: "standalone",
			id: "temperature",
			name: "Temperature",
			icon: "thermostat",
			type: MeasurementType.Number,
			unit: "C",
			controllable: false,
			min: 0,
			max: 40,
			steps: [10, 20],
			disabled: false,
			alarms: [],
			actions: [],
			schedules: []
		}
	]
};
const managementAsset = (id: string, links: string[] = []): Asset => ({
	id,
	name: id,
	icon: "home",
	links,
	deviceIds: []
});
const managementAssets = [
	managementAsset("root", ["house", "cabin"]),
	managementAsset("house", ["kitchen"]),
	managementAsset("cabin", ["kitchen"]),
	managementAsset("kitchen"),
	managementAsset("unlinked")
];

const assetDraftRoutes = (
	<>
		<Route index element={<AssetEdit />} />
		<Route path="links" element={<AssetSelection field="links" />} />
		<Route path="devices" element={<AssetSelection field="deviceIds" />} />
		<Route path="summary" element={<AssetSummarySelection />} />
	</>
);

const deviceDraftRoutes = (
	<>
		<Route index element={<DeviceEdit />} />
		<Route path="measurements/new" element={<MeasurementEdit />} />
		<Route
			path="measurements/:measurementId/edit"
			element={<MeasurementEdit />}
		/>
		<Route
			path="measurements/:measurementId/delete"
			element={<MeasurementDelete />}
		/>
	</>
);

function renderManagement(
	path: string,
	assets: Asset[] = managementAssets,
	devices: Device[] = [managementDevice],
	loading = false
) {
	const values = new ValueContextEmitter();
	values.set("standalone-temperature", {
		deviceId: "standalone",
		measurementId: "temperature",
		value: 22,
		time: Date.now()
	});
	return render(
		<ValuesContext.Provider value={{ values }}>
			<AssetsContext.Provider value={{ assets, devices, loading }}>
				<AlarmsContext.Provider value={{ alarms: [] }}>
					<MemoryRouter initialEntries={[path]}>
						<Routes>
							<Route path="/assets/*" element={<AssetView />} />
							<Route
								path="/system/assets"
								element={<AssetManagement />}
							/>
							<Route
								path="/system/assets/new"
								element={<AssetManagement create />}
							>
								{assetDraftRoutes}
							</Route>
							<Route
								path="/system/assets/:assetId"
								element={<AssetManagement />}
							>
								{assetDraftRoutes}
								<Route
									path="delete"
									element={<AssetDelete />}
								/>
							</Route>
							<Route
								path="/system/devices"
								element={<DeviceManagement />}
							/>
							<Route
								path="/system/devices/new"
								element={<DeviceManagement create />}
							>
								{deviceDraftRoutes}
							</Route>
							<Route
								path="/system/devices/:deviceId"
								element={<DeviceManagement />}
							>
								{deviceDraftRoutes}
								<Route
									path="delete"
									element={<DeviceDelete />}
								/>
							</Route>
							<Route
								path="/devices/:deviceId"
								element={<DeviceLayout />}
							>
								<Route index element={<DeviceView />} />
								<Route
									path="alarms"
									element={<DeviceAlarms />}
								/>
								<Route
									path="actions"
									element={<DeviceActions />}
								/>
								<Route
									path="schedules"
									element={<DeviceSchedules />}
								/>
							</Route>
							<Route path="/alarms" element={<p>Alarm list</p>} />
							<Route
								path="/system"
								element={<p>System overview</p>}
							/>
						</Routes>
					</MemoryRouter>
				</AlarmsContext.Provider>
			</AssetsContext.Provider>
		</ValuesContext.Provider>
	);
}

// Existing items show their ID as text, new items as an editable field.
function idValue() {
	const field = screen.getByLabelText("ID");
	return field instanceof HTMLInputElement ? field.value : field.textContent;
}

function expectReadOnlyId() {
	expect(screen.getByLabelText("ID").tagName).toBe("SPAN");
	expect(screen.queryByRole("textbox", { name: "ID" })).toBeNull();
}

function goBack() {
	fireEvent.click(screen.getByRole("img", { name: "Takaisin" }));
}

// MUI renders an empty selection as a zero-width space.
function selectedText(combobox: string, index = 0) {
	return screen
		.getAllByRole("combobox", { name: combobox })
		[index]?.textContent.replace("\u200b", "");
}

// Current value of an asset relationship row in the asset form.
// Rows of the summary card on the asset form.
function summaryRows() {
	const card = screen
		.getByRole("heading", { level: 3, name: "Yhteenveto" })
		.closest(".grid-item");
	return [...(card?.querySelectorAll("tbody tr") ?? [])].map(
		(row) => row.textContent
	);
}

function selectionText(title: string) {
	const card = screen
		.getByRole("heading", { level: 3, name: title })
		.closest(".grid-item");
	const names = [
		...(card?.querySelectorAll("tbody th span:last-child") ?? [])
	].map((name) => name.textContent);
	return names.join(", ") || "-";
}

test("orderAssets lists the root tree first, each asset once, then unlinked assets", () => {
	expect(
		orderAssets([
			managementAsset("unlinked"),
			managementAsset("kitchen", ["root"]),
			managementAsset("root", ["house", "missing", "kitchen"]),
			managementAsset("house", ["kitchen"])
		]).map((asset) => asset.id)
	).toEqual(["root", "house", "kitchen", "unlinked"]);
});

test("Asset management lists all assets with their sub-assets and navigates to details and back", () => {
	renderManagement("/system/assets");
	const rows = screen.getAllByRole("row").slice(1);
	expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual([
		"homeroot",
		"homehouse",
		"homekitchen",
		"homecabin",
		"homeunlinked"
	]);
	expect(rows[0]?.textContent).toContain("house, cabin");
	expect(screen.queryByRole("link")).toBeNull();
	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa kohdetta house" })
	);
	expect(idValue()).toBe("house");
	goBack();
	expect(
		screen.getByRole("button", { name: "Muokkaa kohdetta kitchen" })
	).toBeTruthy();
	goBack();
	expect(screen.getByText("System overview")).toBeTruthy();
});

test("Asset forms resolve assigned device and summary IDs", () => {
	renderManagement("/system/assets/root", [
		{
			...managementAsset("root", ["house"]),
			deviceIds: [managementDevice.id],
			summary: {
				devices: [
					{
						deviceId: managementDevice.id,
						displayName: "Kitchen reading",
						measurementIds: ["temperature"]
					}
				]
			}
		},
		managementAsset("house")
	]);
	expect(summaryRows()).toEqual([
		`Kitchen reading${managementDevice.name}: Temperature`
	]);
	expect(selectionText("Laitteet")).toBe(managementDevice.name);
	expect(selectionText("Alikohteet")).toBe("house");
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Asset form edits local relationships without mutating the shared catalog", () => {
	const house = {
		...managementAsset("house", ["kitchen"]),
		deviceIds: [managementDevice.id]
	};
	renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		house,
		managementAsset("kitchen")
	]);
	expectReadOnlyId();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft house" }
	});
	fireEvent.change(screen.getByLabelText("Kuvake"), {
		target: { value: "cottage" }
	});

	fireEvent.click(screen.getByRole("button", { name: "Valitse alikohteet" }));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"Alikohteet"
	);
	expect(
		screen
			.getAllByRole<HTMLInputElement>("checkbox")
			.map((checkbox) => checkbox.checked)
	).toEqual([false, true]);
	expect(screen.queryByRole("checkbox", { name: "house" })).toBeNull();
	for (const checkbox of screen.getAllByRole("checkbox")) {
		expect(
			checkbox.closest("tr")?.firstElementChild?.contains(checkbox)
		).toBe(true);
	}
	fireEvent.click(screen.getByRole("checkbox", { name: "kitchen" }));
	fireEvent.click(screen.getByRole("checkbox", { name: "root" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));

	fireEvent.click(screen.getByRole("button", { name: "Valitse laitteet" }));
	fireEvent.click(
		screen.getByRole("checkbox", { name: managementDevice.name })
	);
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));

	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft house"
	);
	expect(screen.getByLabelText<HTMLInputElement>("Kuvake").value).toBe(
		"cottage"
	);
	expect(selectionText("Alikohteet")).toBe("root");
	expect(selectionText("Laitteet")).toBe("-");
	expect(house.name).toBe("house");
	expect(house.links).toEqual(["kitchen"]);
	expect(house.deviceIds).toEqual([managementDevice.id]);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Asset selection keeps the draft unchanged when cancelled or left", () => {
	renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		managementAsset("house", ["kitchen"]),
		managementAsset("kitchen")
	]);
	fireEvent.click(screen.getByRole("button", { name: "Valitse alikohteet" }));
	fireEvent.click(screen.getByRole("checkbox", { name: "root" }));
	expect(screen.getByRole("button", { name: "Peruuta" }).classList).toContain(
		"danger"
	);
	fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
	expect(selectionText("Alikohteet")).toBe("kitchen");

	fireEvent.click(screen.getByRole("button", { name: "Valitse alikohteet" }));
	fireEvent.click(screen.getByRole("checkbox", { name: "kitchen" }));
	goBack();
	expect(selectionText("Alikohteet")).toBe("kitchen");
	goBack();
	expect(
		screen.getByRole("button", { name: "Muokkaa kohdetta house" })
	).toBeTruthy();
});

test("Asset selection shows an empty state without candidates", () => {
	renderManagement(
		"/system/assets/root/devices",
		[managementAsset("root")],
		[]
	);
	expect(screen.getByText("Ei laitteita.")).toBeTruthy();
	expect(screen.queryByRole("checkbox")).toBeNull();
});

const secondDevice: Device = {
	...managementDevice,
	id: "second",
	name: "Second sensor",
	measurements: managementDevice.measurements.map((measurement) => ({
		...measurement,
		deviceId: "second",
		id: "humidity",
		name: "Humidity"
	}))
};

test("summaryFrom joins consecutive rows with the same name and device", () => {
	expect(
		summaryFrom([
			{ name: "Kitchen", deviceId: "standalone", measurementId: "a" },
			{ name: " Kitchen ", deviceId: "standalone", measurementId: "b" },
			{ name: "Kitchen", deviceId: "standalone", measurementId: "a" },
			{ name: "Other", deviceId: "standalone", measurementId: "c" },
			{ name: "Kitchen", deviceId: "second", measurementId: "d" }
		])
	).toEqual({
		devices: [
			{
				deviceId: "standalone",
				displayName: "Kitchen",
				measurementIds: ["a", "b"]
			},
			{
				deviceId: "standalone",
				displayName: "Other",
				measurementIds: ["c"]
			},
			{
				deviceId: "second",
				displayName: "Kitchen",
				measurementIds: ["d"]
			}
		]
	});
	expect(summaryFrom([])).toBeNull();
});

test("Asset summary rows are edited on their own page", () => {
	const asset: Asset = {
		...managementAsset("root"),
		summary: {
			devices: [
				{
					deviceId: managementDevice.id,
					displayName: "Kitchen reading",
					measurementIds: ["temperature"]
				}
			]
		}
	};
	renderManagement(
		"/system/assets/root",
		[asset],
		[managementDevice, secondDevice]
	);
	const openSummary = () => {
		fireEvent.click(
			screen.getByRole("button", {
				name: "Valitse yhteenvedon mittaukset"
			})
		);
	};

	openSummary();
	expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
	expect(
		screen.getByRole<HTMLInputElement>("textbox", { name: "Nimi 1" }).value
	).toBe("Kitchen reading");
	expect(selectedText("Laite 1")).toBe(managementDevice.name);
	expect(selectedText("Mittaus 1")).toBe("Temperature");
	fireEvent.change(screen.getByRole("textbox", { name: "Nimi 1" }), {
		target: { value: "Draft reading" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Lisää" }));
	expect(
		screen.getByRole<HTMLInputElement>("textbox", { name: "Nimi 2" }).value
	).toBe(managementDevice.name);
	expect(screen.getByRole("button", { name: "Peruuta" }).classList).toContain(
		"danger"
	);
	fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
	expect(summaryRows()).toEqual([
		`Kitchen reading${managementDevice.name}: Temperature`
	]);

	openSummary();
	fireEvent.change(screen.getByRole("textbox", { name: "Nimi 1" }), {
		target: { value: "Draft reading" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Lisää" }));
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Laite 2" }));
	fireEvent.click(screen.getByRole("option", { name: "Second sensor" }));
	// A default name follows the device.
	expect(
		screen.getByRole<HTMLInputElement>("textbox", { name: "Nimi 2" }).value
	).toBe("Second sensor");
	expect(selectedText("Mittaus 2")).toBe("Humidity");
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(summaryRows()).toEqual([
		`Draft reading${managementDevice.name}: Temperature`,
		"Second sensorSecond sensor: Humidity"
	]);

	openSummary();
	fireEvent.click(screen.getByRole("button", { name: "Poista rivi 1" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(summaryRows()).toEqual(["Second sensorSecond sensor: Humidity"]);

	openSummary();
	fireEvent.click(screen.getByRole("button", { name: "Poista rivi 1" }));
	expect(screen.getByText("Ei mittauksia.")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByText("Ei mittauksia.")).toBeTruthy();

	expect(asset.summary?.devices).toHaveLength(1);
	expect(asset.summary?.devices[0]?.displayName).toBe("Kitchen reading");
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Asset summary rows need a name and a measurement", () => {
	renderManagement(
		"/system/assets/root/summary",
		[managementAsset("root")],
		[{ ...secondDevice, measurements: [] }]
	);
	fireEvent.click(screen.getByRole("button", { name: "Lisää" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByRole("alert").textContent).toBe(
		"Anna jokaiselle riville nimi, laite ja mittaus."
	);
});

test("Asset management drafts are discarded when returning to the list", () => {
	renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		{ ...managementAsset("house"), deviceIds: [managementDevice.id] }
	]);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft house" }
	});
	goBack();
	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa kohdetta house" })
	);
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe("house");
});

test("New assets get a read-only ID from the name and keep the draft across selection pages", () => {
	renderManagement("/system/assets", [
		managementAsset("root", ["house"]),
		managementAsset("house")
	]);
	fireEvent.click(screen.getByRole("button", { name: "Uusi kohde" }));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"Uusi kohde"
	);
	expectReadOnlyId();
	expect(screen.queryByRole("alert")).toBeNull();
	const name = screen.getByLabelText("Nimi");
	fireEvent.change(name, { target: { value: "House" } });
	expect(idValue()).toBe("house");
	expect(screen.getByRole("alert").textContent).toBe("ID on jo käytössä.");
	fireEvent.change(name, { target: { value: "New" } });
	expect(screen.getByRole("alert").textContent).toBe("ID on jo käytössä.");
	fireEvent.change(name, { target: { value: "Garage" } });
	expect(idValue()).toBe("garage");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();

	fireEvent.click(screen.getByRole("button", { name: "Valitse alikohteet" }));
	expect(
		screen
			.getAllByRole("checkbox")
			.map((checkbox) => checkbox.closest("tr")?.textContent)
	).toEqual(["homeroot", "homehouse"]);
	fireEvent.click(screen.getByRole("checkbox", { name: "house" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(idValue()).toBe("garage");
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Garage"
	);
	expect(selectionText("Alikohteet")).toBe("house");
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
	goBack();
	expect(
		screen.getByRole("button", { name: "Muokkaa kohdetta root" })
	).toBeTruthy();
});

test("Deleting an asset asks for confirmation", () => {
	renderManagement("/system/assets/garage", [
		managementAsset("root", ["house"]),
		managementAsset("house"),
		managementAsset("garage")
	]);
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		screen.getByText("Haluatko varmasti poistaa kohteen garage?")
	).toBeTruthy();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Poista" })
			.disabled
	).toBe(true);
	fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
	expect(idValue()).toBe("garage");
});

test("idFromName makes URL friendly IDs", () => {
	expect(idFromName("  Sähkö & vesi: Åland 2 ")).toBe("sahko-vesi-aland-2");
	expect(idFromName("Olohuone")).toBe("olohuone");
	expect(idFromName("!!!")).toBe("");
});

test("Asset list has no delete buttons", () => {
	renderManagement("/system/assets", [
		managementAsset("root", ["house"]),
		managementAsset("house")
	]);
	expect(
		screen.getByRole("button", { name: "Muokkaa kohdetta house" })
	).toBeTruthy();
	expect(screen.queryByRole("button", { name: /Poista/ })).toBeNull();
});

test("The root asset cannot be deleted", () => {
	renderManagement("/system/assets/root", [managementAsset("root")]);
	expect(idValue()).toBe("root");
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Poista" })
			.disabled
	).toBe(true);
	cleanup();
	renderManagement("/system/assets/root/delete", [managementAsset("root")]);
	expect(screen.getByText("Juurikohdetta ei voi poistaa.")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
});

test("Sub-assets of other assets cannot be deleted", () => {
	const assets = [
		managementAsset("root", ["house"]),
		managementAsset("house")
	];
	renderManagement("/system/assets/house", assets);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Poista" })
			.disabled
	).toBe(true);
	cleanup();
	renderManagement("/system/assets/house/delete", assets);
	expect(
		screen.getByText(
			"Kohdetta ei voi poistaa, koska se on alikohteena kohteissa: root."
		)
	).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
});

test("New devices get a unique ID from the name and can have measurements", () => {
	renderManagement("/system/devices");
	fireEvent.click(screen.getByRole("button", { name: "Uusi laite" }));
	expectReadOnlyId();
	const name = screen.getByLabelText("Nimi");
	fireEvent.change(name, { target: { value: "Standalone" } });
	expect(idValue()).toBe("standalone");
	expect(screen.getByRole("alert").textContent).toBe("ID on jo käytössä.");
	fireEvent.change(name, { target: { value: "Garage sensor" } });
	expect(idValue()).toBe("garage-sensor");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();

	fireEvent.click(screen.getByRole("button", { name: "Uusi mittapiste" }));
	expectReadOnlyId();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Humidity" }
	});
	expect(idValue()).toBe("humidity");
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(idValue()).toBe("garage-sensor");
	expect(
		screen.getByRole("button", { name: "Muokkaa mittapistettä Humidity" })
	).toBeTruthy();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Existing device IDs are read-only and deleting asks for confirmation", () => {
	renderManagement("/system/devices/standalone", [
		{ ...managementAsset("house"), deviceIds: [managementDevice.id] }
	]);
	expectReadOnlyId();
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		screen.getByText(
			`Haluatko varmasti poistaa laitteen ${managementDevice.name}?`
		)
	).toBeTruthy();
	expect(
		screen.getByText("Laite on käytössä kohteissa: house.")
	).toBeTruthy();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Poista" })
			.disabled
	).toBe(true);
	goBack();
	expect(idValue()).toBe(managementDevice.id);
});

test("Device management groups devices by integration and opens details", () => {
	const shellyDevice = {
		...managementDevice,
		id: "shelly",
		name: "Shelly sensor",
		type: DeviceType.ShellyIntegration
	};
	renderManagement("/system/devices", [], [shellyDevice, managementDevice]);
	expect(
		screen.getByRole("heading", { name: "Rest Api Integration" })
	).toBeTruthy();
	expect(
		screen.getByRole("heading", { name: "Shelly Integration" })
	).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "Muokkaa laitetta Shelly sensor" })
	).toBeTruthy();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa laitetta Standalone sensor"
		})
	);
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		managementDevice.name
	);
	expect(screen.queryByText("online")).toBeNull();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
	goBack();
	expect(
		screen.getByRole("heading", { name: "Shelly Integration" })
	).toBeTruthy();
});

test("Device form edits a local draft without enabling Save or exposing operational controls", () => {
	renderManagement("/system/devices/standalone");
	for (const name of ["Tiedot", "Mittapisteet"]) {
		expect(
			screen
				.getByRole("heading", { name })
				.closest(".grid-item")
				?.classList.contains("full-width")
		).toBe(true);
	}
	const save = screen.getByRole<HTMLButtonElement>("button", {
		name: "Tallenna"
	});
	expectReadOnlyId();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft sensor" }
	});
	fireEvent.change(screen.getByLabelText("Kuvake"), {
		target: { value: "thermostat" }
	});
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Tyyppi" }));
	fireEvent.click(screen.getByRole("option", { name: "Shelly Integration" }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft sensor"
	);
	expect(screen.getByLabelText<HTMLInputElement>("Kuvake").value).toBe(
		"thermostat"
	);
	expect(
		screen.getByRole("combobox", { name: "Tyyppi" }).textContent
	).toContain("Shelly Integration");
	expect(managementDevice.name).toBe("Standalone sensor");
	expect(managementDevice.type).toBe(DeviceType.RestApiIntegration);
	expect(save.disabled).toBe(true);
	expect(screen.queryByText("22 C")).toBeNull();
	expect(screen.queryByText("Historia")).toBeNull();
	goBack();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa laitetta Standalone sensor"
		})
	);
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		managementDevice.name
	);
});

test("Device measurement additions return to the same draft with parent changes intact", () => {
	renderManagement("/system/devices/standalone");
	expect(screen.getByRole("heading", { name: "Tiedot" })).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Mittapisteet" })).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Uusi mittapiste" }));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"Uusi mittapiste"
	);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Humidity" }
	});
	fireEvent.change(screen.getByLabelText("Yksikkö"), {
		target: { value: "%" }
	});
	fireEvent.change(screen.getByLabelText("Minimi"), {
		target: { value: "0" }
	});
	fireEvent.change(screen.getByLabelText("Maksimi"), {
		target: { value: "100" }
	});
	fireEvent.change(screen.getByLabelText("Askeleet"), {
		target: { value: "0, 50, 100" }
	});
	fireEvent.click(screen.getByRole("switch", { name: "Ohjattava" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(
		screen.getByRole("row", { name: /Humidity humidity number %/ })
	).toBeTruthy();
	expect(managementDevice.measurements).toHaveLength(1);
	expect(managementDevice.name).toBe("Standalone sensor");
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa mittapistettä Humidity" })
	);
	expect(screen.getByLabelText<HTMLInputElement>("Askeleet").value).toBe(
		"0, 50, 100"
	);
	expect(
		screen.getByRole<HTMLInputElement>("switch", { name: "Ohjattava" })
			.checked
	).toBe(true);
});

test("Measurement edits update the device draft but not the shared measurement", () => {
	renderManagement("/system/devices/standalone");
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
	expect(
		screen
			.getByRole("heading", { name: "Tiedot" })
			.closest(".grid-item")
			?.classList.contains("full-width")
	).toBe(true);
	expectReadOnlyId();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft temperature" }
	});
	fireEvent.change(screen.getByLabelText("Yksikkö"), {
		target: { value: "F" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(
		screen.getByRole("row", {
			name: /Draft temperature temperature number F/
		})
	).toBeTruthy();
	expect(managementDevice.measurements[0]?.name).toBe("Temperature");
	expect(managementDevice.measurements[0]?.unit).toBe("C");
	goBack();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa laitetta Standalone sensor"
		})
	);
	expect(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	).toBeTruthy();
});

test.each([
	["new", "back"],
	["temperature/edit", "back"],
	["new", "cancel"],
	["temperature/edit", "cancel"]
])(
	"Leaving measurement %s with %s keeps the device draft intact",
	(suffix, how) => {
		renderManagement("/system/devices/standalone");
		fireEvent.change(screen.getByLabelText("Nimi"), {
			target: { value: "Draft device" }
		});
		fireEvent.click(
			screen.getByRole("button", {
				name:
					suffix === "new"
						? "Uusi mittapiste"
						: "Muokkaa mittapistettä Temperature"
			})
		);
		fireEvent.change(screen.getByLabelText("Nimi"), {
			target: { value: "Discard me" }
		});
		if (how === "back") {
			goBack();
		} else {
			fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
		}
		expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
			"Draft device"
		);
		expect(screen.queryByText("Discard me")).toBeNull();
		expect(screen.getAllByRole("row")).toHaveLength(6);
	}
);

test("Measurement deletion uses a confirmation page and only affects the local draft", async () => {
	renderManagement("/system/devices/standalone");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	const openDelete = () => {
		fireEvent.click(
			screen.getByRole("button", {
				name: "Muokkaa mittapistettä Temperature"
			})
		);
		fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	};
	openDelete();
	expect(
		screen.getByText("Haluatko varmasti poistaa mittapisteen Temperature?")
	).toBeTruthy();
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(managementDevice.measurements).toHaveLength(1);
	fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	openDelete();
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(await screen.findByText("Ei mittapisteitä.")).toBeTruthy();
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(managementDevice.measurements).toHaveLength(1);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("New measurements have no delete action", () => {
	renderManagement("/system/devices/standalone/measurements/new");
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	expect(screen.getByRole("button", { name: "Peruuta" })).toBeTruthy();
});

test("Measurement delete confirmation supports direct links and back navigation", () => {
	renderManagement(
		"/system/devices/standalone/measurements/temperature/delete"
	);
	expect(
		screen
			.getByRole("heading", { name: "Vahvista poisto" })
			.classList.contains("full-width")
	).toBe(false);
	expect(
		screen
			.getByRole("heading", { name: "Vahvista poisto" })
			.closest(".grid-item")
			?.classList.contains("full-width")
	).toBe(true);
	goBack();
	expect(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	).toBeTruthy();
});

test("Measurement delete handles missing measurements without a delete action", () => {
	renderManagement("/system/devices/standalone/measurements/missing/delete");
	expect(screen.getByText("Mittapistettä ei löytynyt.")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	goBack();
	expect(screen.getByRole("heading", { name: "Mittapisteet" })).toBeTruthy();
});

test("Measurement form rejects duplicate IDs and invalid ranges or steps", () => {
	renderManagement("/system/devices/standalone/measurements/new");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Temperature" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByRole("alert").textContent).toBe(
		"Mittapisteen ID on jo käytössä."
	);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "New measurement" }
	});
	fireEvent.change(screen.getByLabelText("Minimi"), {
		target: { value: "10" }
	});
	fireEvent.change(screen.getByLabelText("Maksimi"), {
		target: { value: "0" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByRole("alert").textContent).toBe(
		"Tarkista minimi ja maksimi."
	);
	fireEvent.change(screen.getByLabelText("Maksimi"), {
		target: { value: "20" }
	});
	fireEvent.change(screen.getByLabelText("Askeleet"), {
		target: { value: "1,,3" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByRole("alert").textContent).toContain(
		"Askelten tulee olla"
	);
	expect(managementDevice.measurements).toHaveLength(1);
});

test("Measurement edit handles a missing measurement", () => {
	renderManagement("/system/devices/standalone/measurements/missing/edit");
	expect(screen.getByText("Mittapistettä ei löytynyt.")).toBeTruthy();
	goBack();
	expect(screen.getByRole("heading", { name: "Mittapisteet" })).toBeTruthy();
});

test("Device view returns to alarms when opened from alarms", () => {
	renderManagement("/devices/standalone?from=alarms");
	goBack();
	expect(screen.getByText("Alarm list")).toBeTruthy();
});

test.each(["Hälytykset", "Toiminnot", "Ajastukset"])(
	"Device %s returns to the asset that opened it",
	(label) => {
		const measurement = managementDevice.measurements[0];
		if (!measurement) {
			throw new Error("Missing test measurement");
		}
		const configuredDevice: Device = {
			...managementDevice,
			measurements: [
				{
					...measurement,
					alarms: [
						{
							name: "High temperature",
							type: AlarmType.ValueUpperLimit,
							limit: 30
						}
					],
					actions: [
						{
							name: "Notify",
							trigger: ActionTrigger.OnChange,
							script: ""
						}
					],
					schedules: [
						{
							name: "Morning",
							type: ScheduleType.Cron,
							options: { expression: "0 8 * * *" },
							value: 20
						}
					]
				}
			]
		};
		renderManagement(
			"/assets/house",
			[
				managementAsset("root", ["house"]),
				{
					...managementAsset("house"),
					deviceIds: [configuredDevice.id]
				}
			],
			[configuredDevice]
		);
		fireEvent.click(
			within(
				screen.getByRole("row", { name: new RegExp(label) })
			).getByRole("button")
		);
		expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
			configuredDevice.name
		);
		fireEvent.click(screen.getByTestId("ChevronLeftIcon"));
		expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
			"house"
		);
		expect(screen.getByText("22 C")).toBeTruthy();
	}
);

test("Asset summary names open the device and return to the asset", () => {
	renderManagement("/assets/house", [
		managementAsset("root", ["house"]),
		{
			...managementAsset("house"),
			summary: {
				devices: [
					{
						deviceId: managementDevice.id,
						displayName: "Kitchen reading",
						measurementIds: ["temperature"]
					}
				]
			}
		}
	]);
	fireEvent.click(screen.getByRole("link", { name: "Kitchen reading" }));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		managementDevice.name
	);
	goBack();
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"house"
	);
	fireEvent.keyDown(screen.getByRole("link", { name: "Kitchen reading" }), {
		key: "Enter"
	});
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		managementDevice.name
	);
});

test("Standalone device back links do not accept external destinations", () => {
	renderManagement("/devices/standalone?returnTo=%2F%2Fexample.com");
	goBack();
	expect(
		screen.getByRole("heading", { name: "Rest Api Integration" })
	).toBeTruthy();
});

test.each([
	["/system/assets", "Ei kohteita."],
	["/system/assets/missing", "Kohdetta ei löytynyt."],
	["/system/devices", "Ei laitteita."],
	["/system/devices/missing", "Laitetta ei löytynyt."],
	["/system/assets/missing/delete", "Kohdetta ei löytynyt."],
	["/system/devices/missing/delete", "Laitetta ei löytynyt."],
	["/devices/missing", "Laitetta ei löytynyt."]
])("Management handles empty or missing records at %s", (path, message) => {
	renderManagement(path, [], []);
	expect(screen.getByText(message)).toBeTruthy();
	expect(screen.getByRole("img", { name: "Takaisin" })).toBeTruthy();
});

test.each([
	"/system/assets",
	"/system/devices",
	"/system/devices/standalone",
	"/devices/standalone"
])("Management waits for the separate catalogs at %s", (path) => {
	renderManagement(path, [], [], true);
	expect(document.querySelector(".loader")).toBeTruthy();
	expect(screen.queryByText(/ei löytynyt/)).toBeNull();
});

function renderRoutes(initialEntry: string) {
	return render(
		<MemoryRouter initialEntries={[initialEntry]}>
			<Routes>
				<Route
					path="/system/assets"
					element={<p>Asset management destination</p>}
				/>
				<Route
					path="/system/devices"
					element={<p>Device management destination</p>}
				/>
				<Route path="/system" element={<System />} />
				<Route path="/system/logs" element={<Logs />} />
				<Route
					path="/system/integrations/:name"
					element={<Integration />}
				/>
				<Route path="/system/services/:name" element={<Service />} />
				<Route path="/system/integrations" element={<Integration />} />
			</Routes>
		</MemoryRouter>
	);
}

beforeEach(() => {
	mockGetSystemStats.mockReset();
	mockGetIntegration.mockReset();
	mockGetService.mockReset();
	mockGetLogs.mockReset();
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

test("System displays server, disk percentage, log, and integration data", async () => {
	mockGetSystemStats.mockResolvedValueOnce(systemStats);
	const { container } = renderRoutes("/system");

	expect(await screen.findByText("Järjestelmä")).toBeTruthy();
	expect(screen.getByText("1 pv 01:01:01")).toBeTruthy();
	expect(screen.getByText("Levytila vapaana")).toBeTruthy();
	expect(screen.getByText("50 %")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Avaa lokit" })).toBeTruthy();
	expect(screen.getByText("Shelly Integration")).toBeTruthy();
	expect(screen.getByText("Data Service")).toBeTruthy();
	expect(container.querySelectorAll(".grid-item")).toHaveLength(4);
	expect(
		Array.from(container.querySelectorAll(".grid-item h3")).map((heading) =>
			heading.textContent.trim()
		)
	).toEqual(["Palvelin", "Kohteiden hallinta", "Integraatiot", "Palvelut"]);
	expect(screen.getByRole("button", { name: "Avaa kohteet" })).toBeTruthy();
	expect(screen.getByRole("button", { name: "Avaa laitteet" })).toBeTruthy();
});

test("System handles a disk without a valid size", async () => {
	mockGetSystemStats.mockResolvedValueOnce({
		...systemStats,
		disk: { size: 0, free: 0 }
	});
	renderRoutes("/system");

	expect(await screen.findByText("Ei saatavilla")).toBeTruthy();
});

test.each([
	["Avaa kohteet", "Asset management destination"],
	["Avaa laitteet", "Device management destination"]
])("System button %s opens its management list", async (name, destination) => {
	mockGetSystemStats.mockResolvedValueOnce(systemStats);
	renderRoutes("/system");
	fireEvent.click(await screen.findByRole("button", { name }));
	expect(screen.getByText(destination)).toBeTruthy();
});

test("System displays an error when stats cannot be loaded", async () => {
	mockGetSystemStats.mockRejectedValueOnce(new Error("offline"));
	renderRoutes("/system");

	expect(
		await screen.findByText("Tietojen hakeminen ei onnistunut.")
	).toBeTruthy();
});

test("Integration displays parameters and opens URL values", async () => {
	mockGetIntegration.mockResolvedValueOnce({
		name: "MatterIntegration",
		parameters: [
			{ name: "Server URL", value: "ws://localhost:5580" },
			{ name: "Connected nodes", value: 3 },
			{ name: "Unsupported scheme", value: "javascript:alert(1)" }
		]
	});
	const open = vi.spyOn(window, "open").mockImplementation(() => null);
	renderRoutes("/system/integrations/MatterIntegration");

	expect(await screen.findByText("Matter Integration")).toBeTruthy();
	expect(screen.getByText("Connected nodes")).toBeTruthy();
	expect(screen.getByText("3")).toBeTruthy();
	expect(screen.getByText("javascript:alert(1)")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Avaa" }));
	expect(open).toHaveBeenCalledWith(
		"ws://localhost:5580",
		"_blank",
		"noopener,noreferrer"
	);
});

test("Integration displays empty and failed parameter states", async () => {
	mockGetIntegration.mockResolvedValueOnce({
		name: "RestApiIntegration",
		parameters: []
	});
	renderRoutes("/system/integrations/RestApiIntegration");
	expect(await screen.findByText("Ei parametreja")).toBeTruthy();

	cleanup();
	mockGetIntegration.mockRejectedValueOnce(new Error("offline"));
	renderRoutes("/system/integrations/UnknownIntegration");
	expect(
		await screen.findByText("Tietojen hakeminen ei onnistunut.")
	).toBeTruthy();
});

test("Service displays parameters", async () => {
	mockGetService.mockResolvedValueOnce({
		name: "DataService",
		parameters: [
			{ name: "Database", value: "TimescaleDatabase" },
			{ name: "Cached values count", value: 3 }
		]
	});
	renderRoutes("/system/services/DataService");

	expect(await screen.findByText("Data Service")).toBeTruthy();
	expect(screen.getByText("Database")).toBeTruthy();
	expect(screen.getByText("TimescaleDatabase")).toBeTruthy();
	expect(screen.getByText("3")).toBeTruthy();
});

test("Service displays empty and failed parameter states", async () => {
	mockGetService.mockResolvedValueOnce({
		name: "DataService",
		parameters: []
	});
	renderRoutes("/system/services/DataService");
	expect(await screen.findByText("Ei parametreja")).toBeTruthy();

	cleanup();
	mockGetService.mockRejectedValueOnce(new Error("offline"));
	renderRoutes("/system/services/UnknownService");
	expect(
		await screen.findByText("Tietojen hakeminen ei onnistunut.")
	).toBeTruthy();
});

test("Logs displays fetched entries and refetches when a level changes", async () => {
	const entry = {
		level: 50,
		time: new Date(2024, 0, 1, 12).getTime(),
		msg: "sensor unavailable",
		err: {
			stack: [
				"Error: sensor unavailable",
				"    at readSensor (sensor.ts:12:3)"
			].join("\n")
		}
	};
	const plainEntry = {
		level: entry.level,
		time: entry.time,
		msg: "reading received"
	};
	mockGetLogs.mockResolvedValue({
		entries: [entry, plainEntry]
	});
	const { container } = renderRoutes("/system/logs");

	expect(await screen.findByText("sensor unavailable")).toBeTruthy();
	expect(container.querySelector(".grid-sub-item")?.textContent).toBe(
		entry.err.stack
	);
	expect(container.querySelectorAll(".grid-sub-item")).toHaveLength(1);
	expect(screen.getByText("reading received")).toBeTruthy();
	expect(mockGetLogs).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "info logs" }));

	await waitFor(() => {
		expect(mockGetLogs).toHaveBeenCalledTimes(2);
	});
	expect(mockGetLogs.mock.calls[1]?.[2]).toEqual(["warn", "error"]);
});

test("Logs displays additional fields passed to the logger", async () => {
	mockGetLogs.mockResolvedValue({
		entries: [
			{
				level: 20,
				time: new Date(2024, 0, 1, 12).getTime(),
				pid: 1,
				hostname: "host",
				msg: "Value type does not match.",
				measurement: { id: "temperature" },
				value: 5
			}
		]
	});
	const { container } = renderRoutes("/system/logs");

	expect(await screen.findByText("Value type does not match.")).toBeTruthy();
	const details = container.querySelector(".grid-sub-item")?.textContent;
	expect(JSON.parse(details ?? "{}")).toEqual({
		measurement: { id: "temperature" },
		value: 5
	});
});

test("Logs handles failed requests and empty level selection", async () => {
	mockGetLogs.mockRejectedValueOnce(new Error("offline"));
	renderRoutes("/system/logs");
	expect(
		await screen.findByText("Tietojen hakeminen ei onnistunut.")
	).toBeTruthy();

	cleanup();
	mockGetLogs.mockResolvedValue({ entries: [] });
	renderRoutes("/system/logs");
	const noMessages = await screen.findByText(
		"Lokimerkintöjä ei löytynyt valituilla ehdoilla."
	);
	expect(noMessages.closest(".grid-item")).not.toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "info logs" }));
	fireEvent.click(screen.getByRole("button", { name: "warn logs" }));
	fireEvent.click(screen.getByRole("button", { name: "error logs" }));

	expect(
		await screen.findByText("Valitse vähintään yksi lokitaso.")
	).toBeTruthy();
});
