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
import i18next from "../../../src/i18n";
import ConfigError from "../../../src/api/ConfigError";
import ConflictError from "../../../src/api/ConflictError";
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
import MeasurementEdit, {
	MeasurementDraft
} from "../../../src/components/system/MeasurementEdit";
import {
	ActionEdit,
	AlarmEdit,
	MeasurementItemDelete,
	ScheduleEdit
} from "../../../src/components/system/MeasurementItemEdit";
import MeasurementSelection from "../../../src/components/system/MeasurementSelection";
import DeviceLayout from "../../../src/components/devices/DeviceLayout";
import DeviceView from "../../../src/components/devices/DeviceView";
import DeviceAlarms from "../../../src/components/devices/DeviceAlarms";
import DeviceActions from "../../../src/components/devices/DeviceActions";
import DeviceSchedules from "../../../src/components/devices/DeviceSchedules";
import DeviceAssets from "../../../src/components/devices/DeviceAssets";
import AssetView from "../../../src/components/assets/AssetView";
import { AssetsContext } from "../../../src/context/AssetsContext";
import { UserContext } from "../../../src/context/UserContext";
import {
	UserRole,
	IntegrationType,
	DeviceType,
	DeviceOnlineStatus,
	MeasurementType,
	ActionTrigger,
	ScheduleType,
	AlarmType
} from "../../../../shared/constants";
import type { User, Asset, Device } from "../../../../shared/model";
import { AppContext } from "../../../src/context/AppContext";
import { AlarmsContext } from "../../../src/context/AlarmsContext";
import {
	ValuesContext,
	ValueContextEmitter
} from "../../../src/context/ValuesContext";
import type { IntegrationDeviceTypes } from "../../../../shared/api";

const mockGetSystemStats = vi.hoisted(() => vi.fn());
const mockGetIntegration = vi.hoisted(() => vi.fn());
const mockGetService = vi.hoisted(() => vi.fn());
const mockGetLogs = vi.hoisted(() => vi.fn());
const mockGetDeviceTypes = vi.hoisted(() => vi.fn());
const mockSaveAssetsConfig = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/SystemApi", () => ({
	default: {
		getSystemStats: mockGetSystemStats,
		getIntegration: mockGetIntegration,
		getService: mockGetService,
		getDeviceTypes: mockGetDeviceTypes,
		saveAssetsConfig: mockSaveAssetsConfig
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

const testDeviceTypes: IntegrationDeviceTypes[] = [
	{
		integration: IntegrationType.RestApiIntegration,
		deviceTypes: [
			{
				type: DeviceType.RuuviTag,
				name: "Ruuvi tag",
				measurements: [
					{
						id: "temperature",
						name: "Lämpötila",
						type: MeasurementType.Number,
						unit: "C",
						icon: "thermostat",
						min: 0,
						max: 40,
						steps: [10, 20]
					},
					{
						id: "humidity",
						name: "Kosteus",
						type: MeasurementType.Number,
						unit: "%",
						icon: "shower"
					}
				]
			},
			{
				type: DeviceType.RuuviAir,
				name: "Ruuvi air",
				measurements: [
					{
						id: "temperature",
						name: "Lämpötila",
						type: MeasurementType.Number,
						unit: "C",
						icon: "thermostat"
					}
				]
			}
		]
	},
	{
		integration: IntegrationType.ShellyIntegration,
		deviceTypes: [
			{
				type: DeviceType.ShellyPlugS,
				name: "Shelly Plug S",
				measurements: [
					{
						id: "relay0",
						name: "Tila",
						type: MeasurementType.Boolean,
						unit: "",
						icon: "power_settings_new",
						controllable: true
					},
					{
						id: "power0",
						name: "Teho",
						type: MeasurementType.Number,
						unit: "W",
						icon: "bolt"
					}
				]
			},
			{
				type: DeviceType.ShellyButton2,
				name: "Shelly Button 2",
				measurements: []
			}
		]
	}
];

const managementDevice: Device = {
	id: "standalone",
	name: "Standalone sensor",
	icon: "sensors",
	integration: IntegrationType.RestApiIntegration,
	type: DeviceType.RuuviTag,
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
	deviceIds: [],
	summary: null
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
		<Route path="measurements" element={<MeasurementSelection />} />
		<Route
			path="measurements/:measurementId"
			element={<MeasurementDraft />}
		>
			<Route path="edit" element={<MeasurementEdit />} />
			<Route path="alarms/:index" element={<AlarmEdit />} />
			<Route
				path="alarms/:index/delete"
				element={<MeasurementItemDelete kind="alarms" />}
			/>
			<Route path="actions/:index" element={<ActionEdit />} />
			<Route
				path="actions/:index/delete"
				element={<MeasurementItemDelete kind="actions" />}
			/>
			<Route path="schedules/:index" element={<ScheduleEdit />} />
			<Route
				path="schedules/:index/delete"
				element={<MeasurementItemDelete kind="schedules" />}
			/>
		</Route>
	</>
);

const admin: User = { username: "admin", locale: "fi", role: UserRole.Admin };

// Several paths are the history, the last one is shown.
function renderManagement(
	path: string | string[],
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
		<UserContext.Provider value={{ user: admin, setUser: vi.fn() }}>
			<ValuesContext.Provider value={{ values }}>
				<AssetsContext.Provider
					value={{ assets, devices, loading, version: "version-1" }}
				>
					<AlarmsContext.Provider value={{ alarms: [] }}>
						<MemoryRouter initialEntries={[path].flat()}>
							<Routes>
								<Route
									path="/assets/*"
									element={<AssetView />}
								/>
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
									<Route
										path="assets"
										element={<DeviceAssets />}
									/>
								</Route>
								<Route
									path="/alarms"
									element={<p>Alarm list</p>}
								/>
								<Route
									path="/system"
									element={<p>System overview</p>}
								/>
							</Routes>
						</MemoryRouter>
					</AlarmsContext.Provider>
				</AssetsContext.Provider>
			</ValuesContext.Provider>
		</UserContext.Provider>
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

// Text of the tooltip shown when hovering the element.
async function tooltipText(target: Element | null | undefined) {
	if (!target) {
		throw new Error("Tooltip target not found");
	}
	fireEvent.mouseOver(target);
	return (await screen.findByRole("tooltip")).textContent;
}

function goBack() {
	fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));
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
		`Kitchen reading${managementDevice.name}Temperature`
	]);
	expect(selectionText("Laitteet")).toBe(managementDevice.name);
	expect(selectionText("Alikohteet")).toBe("house");
	const headers = (title: string) =>
		[
			...(screen
				.getByRole("heading", { level: 3, name: title })
				.closest(".grid-item")
				?.querySelectorAll("thead th") ?? [])
		].map((header) => header.textContent);
	for (const row of document.querySelectorAll("thead tr")) {
		expect(row.classList).toContain("underline");
	}
	expect(headers("Alikohteet")).toEqual(["Kohde"]);
	expect(headers("Laitteet")).toEqual(["Laite"]);
	expect(headers("Yhteenveto")).toEqual(["Nimi", "Laite", "Mittaukset"]);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(false);
});

test("Asset form edits local relationships without mutating the shared catalog and saves them", async () => {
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

	fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
	expect(mockSaveAssetsConfig).toHaveBeenCalledWith(
		[
			{
				id: "standalone",
				integration: IntegrationType.RestApiIntegration,
				type: DeviceType.RuuviTag,
				name: "Standalone sensor",
				icon: "sensors",
				measurements: [
					{
						id: "temperature",
						name: "Temperature",
						controllable: false,
						actions: [],
						alarms: [],
						schedules: []
					}
				]
			}
		],
		[
			{
				id: "root",
				name: "root",
				icon: "home",
				links: ["house"],
				devices: []
			},
			{
				id: "house",
				name: "Draft house",
				icon: "cottage",
				links: ["root"],
				devices: []
			},
			{
				id: "kitchen",
				name: "kitchen",
				icon: "home",
				links: [],
				devices: []
			}
		],
		"version-1"
	);
	expect(
		await screen.findByRole("button", { name: "Uusi kohde" })
	).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "Muokkaa kohdetta house" })
	).toBeTruthy();
});

test.each([
	{
		error: new ConfigError("deviceNotFound", "Not found.", {
			device: "missing"
		}),
		reason: 'Laitetta "missing" ei löydy.'
	},
	{ error: new Error("Disk full"), reason: "Disk full" }
])(
	"A rejected save shows $reason and keeps the draft",
	async ({ error, reason }) => {
		mockSaveAssetsConfig.mockRejectedValueOnce(error);
		renderManagement("/system/assets/house", [
			managementAsset("root", ["house"]),
			managementAsset("house")
		]);
		fireEvent.change(screen.getByLabelText("Nimi"), {
			target: { value: "Draft house" }
		});
		fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
		expect((await screen.findByRole("alert")).textContent).toBe(
			`Tallentaminen epäonnistui: ${reason}`
		);
		expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
			"Draft house"
		);
		expect(
			screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
				.disabled
		).toBe(false);
	}
);

test("A draft is saved with the version it was opened with", async () => {
	const management = (version: string) => (
		<AssetsContext.Provider
			value={{ assets: [managementAsset("house")], devices: [], version }}
		>
			<MemoryRouter initialEntries={["/system/assets/house"]}>
				<Routes>
					<Route
						path="/system/assets/:assetId"
						element={<AssetManagement />}
					>
						<Route index element={<AssetEdit />} />
						<Route path="delete" element={<AssetDelete />} />
					</Route>
				</Routes>
			</MemoryRouter>
		</AssetsContext.Provider>
	);
	const conflict = new ConflictError();
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	const { rerender } = render(management("version-1"));
	rerender(management("version-2"));

	mockSaveAssetsConfig.mockRejectedValueOnce(conflict);
	fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Tallentaminen epäonnistui: Kohteita tai laitteita on muutettu muualla. Palaa listaan ja avaa muokkaus uudelleen."
	);
	expect(mockSaveAssetsConfig).toHaveBeenLastCalledWith(
		expect.any(Array),
		expect.any(Array),
		"version-1"
	);

	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	mockSaveAssetsConfig.mockRejectedValueOnce(conflict);
	fireEvent.click(await screen.findByRole("button", { name: "Poista" }));
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Poistaminen epäonnistui. Kohteita tai laitteita on muutettu muualla. Palaa listaan ja avaa muokkaus uudelleen."
	);
});

test("Asset selection keeps the draft unchanged when left without accepting", () => {
	renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		managementAsset("house", ["kitchen"]),
		managementAsset("kitchen")
	]);
	fireEvent.click(screen.getByRole("button", { name: "Valitse alikohteet" }));
	expect(screen.queryByRole("button", { name: "Peruuta" })).toBeNull();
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
	expect(screen.queryByRole("button", { name: "Peruuta" })).toBeNull();
	goBack();
	expect(summaryRows()).toEqual([
		`Kitchen reading${managementDevice.name}Temperature`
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
		`Draft reading${managementDevice.name}Temperature`,
		"Second sensorSecond sensorHumidity"
	]);

	openSummary();
	fireEvent.click(screen.getByRole("button", { name: "Poista rivi 1" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(summaryRows()).toEqual(["Second sensorSecond sensorHumidity"]);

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
	).toBe(false);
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

test("New assets get a read-only ID from the name, keep the draft across selection pages and are saved", async () => {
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
	fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
	const [, assets] = mockSaveAssetsConfig.mock.calls[0] as [
		unknown,
		{ id: string; links: string[] }[]
	];
	expect(assets.map((asset) => asset.id)).toEqual([
		"root",
		"house",
		"garage"
	]);
	expect(assets[2]?.links).toEqual(["house"]);
	expect(
		await screen.findByRole("button", { name: "Muokkaa kohdetta root" })
	).toBeTruthy();
});

test("New assets cannot be saved without a name", async () => {
	renderManagement("/system/assets/new", [managementAsset("root")]);
	const save = screen.getByRole<HTMLButtonElement>("button", {
		name: "Tallenna"
	});
	expect(save.disabled).toBe(true);
	expect(await tooltipText(save.parentElement)).toBe("ID on pakollinen.");
});

test("Deleting an asset asks for confirmation", async () => {
	renderManagement(
		["/system/assets", "/system/assets/garage"],
		[
			managementAsset("root", ["house"]),
			managementAsset("house"),
			managementAsset("garage")
		]
	);
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		screen.getByText("Haluatko varmasti poistaa kohteen garage?")
	).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Peruuta" })).toBeNull();
	goBack();
	expect(idValue()).toBe("garage");
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		await screen.findByRole("button", { name: "Uusi kohde" })
	).toBeTruthy();
	const [devices, assets] = mockSaveAssetsConfig.mock.calls[0] as [
		{ id: string }[],
		{ id: string }[]
	];
	expect(devices.map((device) => device.id)).toEqual(["standalone"]);
	expect(assets.map((asset) => asset.id)).toEqual(["root", "house"]);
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

test("The root asset cannot be deleted", async () => {
	renderManagement("/system/assets/root", [managementAsset("root")]);
	expect(idValue()).toBe("root");
	const remove = screen.getByRole<HTMLButtonElement>("button", {
		name: "Poista"
	});
	expect(remove.disabled).toBe(true);
	expect(await tooltipText(remove.parentElement)).toBe(
		"Juurikohdetta ei voi poistaa."
	);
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

// Renders a device page and waits for the device types to load.
async function renderDevicePage(
	path: string | string[],
	assets: Asset[] = [],
	devices: Device[] = [managementDevice]
) {
	const result = renderManagement(path, assets, devices);
	await screen.findByRole("heading", { level: 3, name: "Tiedot" });
	return result;
}

async function openDeviceFromList(name: string) {
	fireEvent.click(
		screen.getByRole("button", { name: `Muokkaa laitetta ${name}` })
	);
	await screen.findByRole("heading", { level: 3, name: "Tiedot" });
}

function measurementRow(name: RegExp) {
	return screen.getByRole("row", { name });
}

test("New devices get a unique ID from the name and measurements from the device type and are saved", async () => {
	renderManagement("/system/devices");
	fireEvent.click(screen.getByRole("button", { name: "Uusi laite" }));
	await screen.findByRole("heading", { level: 3, name: "Tiedot" });
	expect(selectedText("Integraatio")).toBe("Rest Api Integration");
	expect(selectedText("Laitetyyppi")).toBe("Ruuvi tag");
	const name = screen.getByLabelText("Nimi");
	fireEvent.change(name, { target: { value: "Standalone" } });
	expect(idValue()).toBe("standalone");
	expect(screen.getByRole("alert").textContent).toBe("ID on jo käytössä.");
	fireEvent.change(name, { target: { value: "Garage sensor" } });
	expect(idValue()).toBe("garage-sensor");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	expect(screen.getByText("Ei mittapisteitä.")).toBeTruthy();

	fireEvent.click(
		screen.getByRole("button", { name: "Valitse mittapisteet" })
	);
	expect(
		screen
			.getAllByRole("checkbox")
			.map((checkbox) => checkbox.closest("tr")?.textContent)
	).toEqual(["thermostatLämpötilatemperature", "showerKosteushumidity"]);
	fireEvent.click(screen.getByRole("checkbox", { name: "Kosteus" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(idValue()).toBe("garage-sensor");
	expect(measurementRow(/Kosteus humidity number %/)).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
	const [devices] = mockSaveAssetsConfig.mock.calls[0] as [unknown[]];
	expect(devices).toEqual([
		expect.objectContaining({ id: "standalone" }),
		{
			id: "garage-sensor",
			integration: IntegrationType.RestApiIntegration,
			type: DeviceType.RuuviTag,
			name: "Garage sensor",
			icon: "",
			measurements: [
				{
					id: "humidity",
					name: "Kosteus",
					controllable: false,
					actions: [],
					alarms: [],
					schedules: []
				}
			]
		}
	]);
	expect(
		await screen.findByRole("button", { name: "Uusi laite" })
	).toBeTruthy();
});

test("New device IDs can be edited and are validated", async () => {
	renderManagement("/system/devices");
	fireEvent.click(screen.getByRole("button", { name: "Uusi laite" }));
	await screen.findByRole("heading", { level: 3, name: "Tiedot" });
	const id = screen.getByRole<HTMLInputElement>("textbox", { name: "ID" });
	const name = screen.getByLabelText("Nimi");
	fireEvent.change(name, { target: { value: "€" } });
	expect(id.value).toBe("");
	expect(screen.getByRole("alert").textContent).toBe("ID on pakollinen.");
	fireEvent.change(id, { target: { value: "Node 12" } });
	expect(screen.getByRole("alert").textContent).toBe(
		"ID:ssä saa olla vain kirjaimia a-z ja A-Z, numeroita ja viivoja (-)."
	);
	fireEvent.change(id, { target: { value: "STANDALONE" } });
	expect(screen.getByRole("alert").textContent).toBe("ID on jo käytössä.");
	// Integrations such as Shelly use upper case IDs, so the case is kept.
	fireEvent.change(id, { target: { value: "C8C9A3A4D8D4" } });
	expect(screen.queryByRole("alert")).toBeNull();
	fireEvent.blur(id);
	expect(id.value).toBe("C8C9A3A4D8D4");
	// An edited ID is no longer filled from the name.
	fireEvent.change(name, { target: { value: "Olohuone" } });
	expect(id.value).toBe("C8C9A3A4D8D4");
});

test("Devices with measurements in an asset summary can only change to types that have them", async () => {
	await renderDevicePage("/system/devices/standalone", [
		{
			...managementAsset("house"),
			summary: {
				devices: [
					{
						deviceId: managementDevice.id,
						displayName: "Reading",
						measurementIds: ["temperature"]
					}
				]
			}
		}
	]);
	expect(
		screen.getByText(
			"Mittapisteet Temperature ovat käytössä kohteiden yhteenvedossa, joten vain integraatiot, joiden laitetyypeissä ne ovat, ovat valittavissa."
		)
	).toBeTruthy();
	// Both device types of the integration have the measurement.
	expect(screen.getAllByText(/joten vain/)).toHaveLength(1);
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Integraatio" }));
	expect(
		screen
			.getByRole("option", { name: "Shelly Integration" })
			.getAttribute("aria-disabled")
	).toBe("true");
	fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
	choose("Laitetyyppi", "Ruuvi air");
	expect(selectedText("Laitetyyppi")).toBe("Ruuvi air");
	expect(measurementRow(/Temperature temperature number C/)).toBeTruthy();
});

test("Device types without the measurements used in a summary are explained", async () => {
	const [temperature] = managementDevice.measurements;
	if (!temperature) {
		throw new Error("Test device has no measurements.");
	}
	const device: Device = {
		...managementDevice,
		measurements: [
			temperature,
			{ ...temperature, id: "humidity", name: "Kosteus" }
		]
	};
	await renderDevicePage(
		"/system/devices/standalone",
		[
			{
				...managementAsset("house"),
				summary: {
					devices: [
						{
							deviceId: device.id,
							displayName: "Reading",
							measurementIds: ["humidity"]
						}
					]
				}
			}
		],
		[device]
	);
	expect(
		screen.getByText(
			"Mittapisteet Kosteus ovat käytössä kohteiden yhteenvedossa, joten vain integraatiot ja laitetyypit, joissa ne ovat, ovat valittavissa."
		)
	).toBeTruthy();
	expect(screen.getAllByText(/joten vain/)).toHaveLength(1);
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Laitetyyppi" }));
	expect(
		screen
			.getByRole("option", { name: "Ruuvi air" })
			.getAttribute("aria-disabled")
	).toBe("true");
});

test("Existing device IDs are read-only and deleting asks for confirmation and saves", async () => {
	await renderDevicePage(["/system/devices", "/system/devices/standalone"]);
	expectReadOnlyId();
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		screen.getByText(
			`Haluatko varmasti poistaa laitteen ${managementDevice.name}?`
		)
	).toBeTruthy();
	goBack();
	expect(idValue()).toBe(managementDevice.id);
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		await screen.findByRole("button", { name: "Uusi laite" })
	).toBeTruthy();
	expect(mockSaveAssetsConfig).toHaveBeenCalledWith(
		[],
		expect.any(Array),
		"version-1"
	);
});

test("Device management lists all devices in one table and opens details", async () => {
	const shellyDevice: Device = {
		...managementDevice,
		id: "shelly",
		name: "Shelly sensor",
		integration: IntegrationType.ShellyIntegration,
		type: DeviceType.ShellyPlugS,
		measurements: []
	};
	renderManagement("/system/devices", [], [shellyDevice, managementDevice]);
	expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(1);
	expect(
		screen
			.getAllByRole("row")
			.map((row) =>
				[...row.querySelectorAll("th, td")].map(
					(cell) => cell.textContent
				)
			)
	).toEqual([
		["Laite", "Integraatio", ""],
		["sensorsShelly sensor", "Shelly Integration", "Muokkaa"],
		["sensorsStandalone sensor", "Rest Api Integration", "Muokkaa"]
	]);
	expect(mockGetDeviceTypes).not.toHaveBeenCalled();
	await openDeviceFromList("Shelly sensor");
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Shelly sensor"
	);
	expect(selectedText("Integraatio")).toBe("Shelly Integration");
	expect(selectedText("Laitetyyppi")).toBe("Shelly Plug S");
	expect(screen.queryByText("online")).toBeNull();
	goBack();
	expect(
		screen.getByRole("heading", { level: 3, name: "Laitteet" })
	).toBeTruthy();
});

test("Changing the integration or device type drops measurements the type does not have", async () => {
	await renderDevicePage("/system/devices/standalone");
	const save = screen.getByRole<HTMLButtonElement>("button", {
		name: "Tallenna"
	});
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft sensor" }
	});
	fireEvent.change(screen.getByLabelText("Kuvake"), {
		target: { value: "thermostat" }
	});
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Integraatio" }));
	fireEvent.click(screen.getByRole("option", { name: "Shelly Integration" }));
	expect(selectedText("Laitetyyppi")).toBe("Shelly Plug S");
	expect(screen.getByText("Ei mittapisteitä.")).toBeTruthy();
	fireEvent.mouseDown(screen.getByRole("combobox", { name: "Laitetyyppi" }));
	fireEvent.click(screen.getByRole("option", { name: "Shelly Button 2" }));
	expect(selectedText("Laitetyyppi")).toBe("Shelly Button 2");
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft sensor"
	);
	expect(screen.getByLabelText<HTMLInputElement>("Kuvake").value).toBe(
		"thermostat"
	);
	expect(managementDevice.name).toBe("Standalone sensor");
	expect(managementDevice.integration).toBe(
		IntegrationType.RestApiIntegration
	);
	expect(managementDevice.measurements).toHaveLength(1);
	expect(save.disabled).toBe(false);
	expect(screen.queryByText("22 C")).toBeNull();
	expect(screen.queryByText("Historia")).toBeNull();
	goBack();
	await openDeviceFromList("Standalone sensor");
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		managementDevice.name
	);
	expect(measurementRow(/Temperature temperature number C/)).toBeTruthy();
});

test("Measurement selection keeps configured measurements and adds new ones from the definition", async () => {
	await renderDevicePage("/system/devices/standalone");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	fireEvent.click(
		screen.getByRole("button", { name: "Valitse mittapisteet" })
	);
	expect(
		screen.getByRole<HTMLInputElement>("checkbox", {
			name: "Temperature"
		}).checked
	).toBe(true);
	fireEvent.click(screen.getByRole("checkbox", { name: "Kosteus" }));
	expect(screen.queryByRole("button", { name: "Peruuta" })).toBeNull();
	goBack();
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(screen.queryByText("Kosteus")).toBeNull();

	fireEvent.click(
		screen.getByRole("button", { name: "Valitse mittapisteet" })
	);
	fireEvent.click(screen.getByRole("checkbox", { name: "Kosteus" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(measurementRow(/Temperature temperature number C/)).toBeTruthy();
	expect(measurementRow(/Kosteus humidity number %/)).toBeTruthy();

	fireEvent.click(
		screen.getByRole("button", { name: "Valitse mittapisteet" })
	);
	fireEvent.click(screen.getByRole("checkbox", { name: "Temperature" }));
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.queryByText("Temperature")).toBeNull();
	expect(measurementRow(/Kosteus humidity number %/)).toBeTruthy();
	expect(managementDevice.measurements).toHaveLength(1);
});

test("Measurement edits change only the name of a non-controllable measurement", async () => {
	await renderDevicePage("/system/devices/standalone");
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
	expectReadOnlyId();
	expect(screen.getByLabelText("Yksikkö").textContent).toBe("C");
	expect(screen.getByLabelText("Minimi").textContent).toBe("0");
	expect(screen.getByLabelText("Maksimi").textContent).toBe("40");
	expect(screen.getByLabelText("Askeleet").textContent).toBe("10, 20");
	expect(screen.getByLabelText("Tyyppi").textContent).toBe("number");
	expect(screen.getAllByRole("textbox")).toHaveLength(1);
	expect(screen.queryByRole("switch", { name: "Ohjattava" })).toBeNull();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "  " }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(screen.getByRole("alert").textContent).toBe("Nimi on pakollinen.");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft temperature" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	expect(
		measurementRow(/Draft temperature temperature number C/)
	).toBeTruthy();
	expect(managementDevice.measurements[0]?.name).toBe("Temperature");
});

test("Control of a controllable measurement can be turned off and on again", async () => {
	const plug: Device = {
		...managementDevice,
		id: "plug",
		name: "Plug",
		integration: IntegrationType.ShellyIntegration,
		type: DeviceType.ShellyPlugS,
		measurements: [
			{
				deviceId: "plug",
				id: "relay0",
				name: "Tila",
				icon: "power_settings_new",
				type: MeasurementType.Boolean,
				unit: "",
				controllable: true,
				min: undefined,
				max: undefined,
				disabled: false,
				alarms: [],
				actions: [],
				schedules: []
			}
		]
	};
	await renderDevicePage("/system/devices/plug", [], [plug]);
	const openRelay = () => {
		fireEvent.click(
			screen.getByRole("button", { name: "Muokkaa mittapistettä Tila" })
		);
	};
	const relaySwitch = () =>
		screen.getByRole<HTMLInputElement>("switch", { name: "Ohjattava" });
	openRelay();
	expect(relaySwitch().checked).toBe(true);
	fireEvent.click(relaySwitch());
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	openRelay();
	expect(relaySwitch().checked).toBe(false);
	fireEvent.click(relaySwitch());
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
	openRelay();
	expect(relaySwitch().checked).toBe(true);
	expect(plug.measurements[0]?.controllable).toBe(true);
});

test("Leaving measurement edit keeps the device draft intact", async () => {
	await renderDevicePage("/system/devices/standalone");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Discard me" }
	});
	expect(screen.queryByRole("button", { name: "Peruuta" })).toBeNull();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	goBack();
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(screen.queryByText("Discard me")).toBeNull();
	expect(measurementRow(/Temperature temperature number C/)).toBeTruthy();
});

test("Devices used in an asset cannot be deleted", async () => {
	const assets = [
		{ ...managementAsset("house"), deviceIds: [managementDevice.id] }
	];
	await renderDevicePage("/system/devices/standalone", assets);
	const remove = screen.getByRole<HTMLButtonElement>("button", {
		name: "Poista"
	});
	expect(remove.disabled).toBe(true);
	// Touch screens open the tooltip with a click.
	fireEvent.click(remove);
	expect((await screen.findByRole("tooltip")).textContent).toBe(
		"Laitetta ei voi poistaa, koska se on käytössä kohteissa: house."
	);
	cleanup();
	renderManagement("/system/devices/standalone/delete", assets);
	expect(
		await screen.findByText(
			"Laitetta ei voi poistaa, koska se on käytössä kohteissa: house."
		)
	).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
});

test("Measurements shown in an asset summary cannot be unselected", async () => {
	await renderDevicePage("/system/devices/standalone", [
		{
			...managementAsset("house"),
			summary: {
				devices: [
					{
						deviceId: managementDevice.id,
						displayName: "Reading",
						measurementIds: ["temperature"]
					}
				]
			}
		}
	]);
	fireEvent.click(
		screen.getByRole("button", { name: "Valitse mittapisteet" })
	);
	const temperature = screen.getByRole<HTMLInputElement>("checkbox", {
		name: "Temperature"
	});
	expect(temperature.checked).toBe(true);
	expect(temperature.disabled).toBe(true);
	expect(
		screen.getByRole<HTMLInputElement>("checkbox", { name: "Kosteus" })
			.disabled
	).toBe(false);
	expect(
		await tooltipText(temperature.closest("td")?.firstElementChild)
	).toBe("Mittapiste on käytössä kohteiden yhteenvedossa: house.");
});

// Opens the edit page of the Temperature measurement.
async function openTemperature() {
	await renderDevicePage("/system/devices/standalone");
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
}

function cardRows(title: string) {
	const card = screen
		.getByRole("heading", { level: 3, name: title })
		.closest(".grid-item");
	return [...(card?.querySelectorAll("tbody tr") ?? [])].map((row) =>
		[...row.querySelectorAll("td")].map((cell) => cell.textContent)
	);
}

function choose(combobox: string, option: string) {
	fireEvent.mouseDown(screen.getByRole("combobox", { name: combobox }));
	fireEvent.click(screen.getByRole("option", { name: option }));
}

function accept() {
	fireEvent.click(screen.getByRole("button", { name: "Hyväksy" }));
}

test("Alarms of a measurement are added, edited and deleted in the measurement draft", async () => {
	await openTemperature();
	expect(screen.getByText("Ei hälytyksiä.")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Lisää hälytykset" }));
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	accept();
	expect(screen.getByRole("alert").textContent).toBe("Nimi on pakollinen.");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Too hot" }
	});
	accept();
	expect(screen.getByRole("alert").textContent).toBe(
		"Raja-arvon on oltava numero."
	);
	fireEvent.change(screen.getByLabelText("Raja-arvo"), {
		target: { value: "30" }
	});
	accept();
	expect(cardRows("Hälytykset")).toEqual([
		["Too hot", "Yläraja", "30", "Muokkaa"]
	]);

	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa hälytystä Too hot" })
	);
	choose("Tyyppi", "Vanhentunut arvo");
	fireEvent.change(screen.getByLabelText("Raja-arvo (ms)"), {
		target: { value: "60000" }
	});
	accept();
	expect(cardRows("Hälytykset")).toEqual([
		["Too hot", "Vanhentunut arvo", "60000", "Muokkaa"]
	]);

	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa hälytystä Too hot" })
	);
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(
		screen.getByText("Haluatko varmasti poistaa hälytyksen Too hot?")
	).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(await screen.findByText("Ei hälytyksiä.")).toBeTruthy();
});

test("The minimum interval of an alarm is optional and saved with the device", async () => {
	await openTemperature();
	const openAlarm = () => {
		fireEvent.click(
			screen.getByRole("button", { name: "Muokkaa hälytystä Too hot" })
		);
	};
	const interval = () =>
		screen.getByLabelText<HTMLInputElement>(
			"Ilmoitusten vähimmäisväli (ms)"
		);
	const savedAlarms = () => {
		const [devices] = mockSaveAssetsConfig.mock.lastCall as [
			{ measurements: { id: string; alarms: unknown[] }[] }[]
		];
		return devices[0]?.measurements.find(({ id }) => id === "temperature")
			?.alarms;
	};
	fireEvent.click(screen.getByRole("button", { name: "Lisää hälytykset" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Too hot" }
	});
	fireEvent.change(screen.getByLabelText("Raja-arvo"), {
		target: { value: "30" }
	});
	fireEvent.change(interval(), { target: { value: "-1" } });
	accept();
	expect(screen.getByRole("alert").textContent).toBe(
		"Vähimmäisvälin on oltava vähintään 0."
	);
	fireEvent.change(interval(), { target: { value: "60000" } });
	accept();
	openAlarm();
	expect(interval().value).toBe("60000");
	accept();
	accept();
	fireEvent.click(await screen.findByRole("button", { name: "Tallenna" }));
	const alarm = { name: "Too hot", type: "value.upper-limit", limit: 30 };
	expect(savedAlarms()).toEqual([{ ...alarm, minInterval: 60000 }]);
});

test("An empty minimum interval is left out of the alarm", async () => {
	await openTemperature();
	fireEvent.click(screen.getByRole("button", { name: "Lisää hälytykset" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Too hot" }
	});
	fireEvent.change(screen.getByLabelText("Raja-arvo"), {
		target: { value: "30" }
	});
	accept();
	accept();
	fireEvent.click(await screen.findByRole("button", { name: "Tallenna" }));
	const [devices] = mockSaveAssetsConfig.mock.lastCall as [unknown[]];
	expect(JSON.stringify(devices)).toContain('"limit":30}');
});

test("Measurement changes are applied to the device draft only when accepted", async () => {
	await openTemperature();
	fireEvent.click(screen.getByRole("button", { name: "Lisää toiminnot" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Notify" }
	});
	choose("Laukaisin", "Alkuarvon saapuessa");
	accept();
	expect(screen.getByRole("alert").textContent).toBe(
		"Skripti on pakollinen."
	);
	expect(
		screen
			.getByRole("textbox", { name: "Skripti" })
			.getAttribute("aria-describedby")
	).toBeTruthy();
	expect(
		screen.getByText("this.sendPushNotification(otsikko, viesti)")
	).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Skripti"), {
		target: { value: "this.sendPushNotification('a', 'b'" }
	});
	accept();
	expect(screen.getByRole("alert").textContent).toMatch(
		/^Skriptissä on virhe: /
	);
	fireEvent.change(screen.getByLabelText("Skripti"), {
		target: { value: "this.sendPushNotification('a', 'b');" }
	});
	accept();
	expect(cardRows("Toiminnot")).toEqual([
		["Notify", "Alkuarvon saapuessa", "Muokkaa"]
	]);
	// Leaving without accepting drops the action.
	goBack();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
	expect(screen.getByText("Ei toimintoja.")).toBeTruthy();

	fireEvent.click(screen.getByRole("button", { name: "Lisää toiminnot" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Notify" }
	});
	fireEvent.change(screen.getByLabelText("Skripti"), {
		target: { value: "return;" }
	});
	accept();
	accept();
	fireEvent.click(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	);
	expect(cardRows("Toiminnot")).toEqual([
		["Notify", "Arvon muuttuessa", "Muokkaa"]
	]);
	expect(managementDevice.measurements[0]?.actions).toEqual([]);
});

test("Schedules use the value type of the measurement", async () => {
	await openTemperature();
	fireEvent.click(screen.getByRole("button", { name: "Lisää ajastukset" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Evening" }
	});
	fireEvent.change(screen.getByLabelText("Lauseke"), {
		target: { value: "0 20 * * *" }
	});
	fireEvent.change(screen.getByLabelText("Arvo"), {
		target: { value: "21.5" }
	});
	accept();
	expect(cardRows("Ajastukset")).toEqual([
		["Evening", "0 20 * * *", "21.5", "Muokkaa"]
	]);

	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa ajastusta Evening" })
	);
	choose("Tyyppi", "Auringon mukaan");
	choose("Ajankohta", "dusk");
	accept();
	expect(screen.getByRole("alert").textContent).toBe(
		"Leveys- ja pituusasteen on oltava numeroita."
	);
	fireEvent.change(screen.getByLabelText("Leveysaste"), {
		target: { value: "63.1" }
	});
	fireEvent.change(screen.getByLabelText("Pituusaste"), {
		target: { value: "21.6" }
	});
	accept();
	expect(cardRows("Ajastukset")).toEqual([
		["Evening", "dusk", "21.5", "Muokkaa"]
	]);
});

test("Schedules of a boolean measurement choose on or off", async () => {
	const plug: Device = {
		...managementDevice,
		id: "plug",
		name: "Plug",
		integration: IntegrationType.ShellyIntegration,
		type: DeviceType.ShellyPlugS,
		measurements: [
			{
				deviceId: "plug",
				id: "relay0",
				name: "Tila",
				icon: "power_settings_new",
				type: MeasurementType.Boolean,
				unit: "",
				controllable: true,
				min: undefined,
				max: undefined,
				disabled: false,
				alarms: [],
				actions: [],
				schedules: []
			}
		]
	};
	await renderDevicePage("/system/devices/plug", [], [plug]);
	fireEvent.click(
		screen.getByRole("button", { name: "Muokkaa mittapistettä Tila" })
	);
	fireEvent.click(screen.getByRole("button", { name: "Lisää ajastukset" }));
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Off" }
	});
	fireEvent.change(screen.getByLabelText("Lauseke"), {
		target: { value: "0 23 * * *" }
	});
	choose("Arvo", "Pois");
	accept();
	expect(cardRows("Ajastukset")).toEqual([
		["Off", "0 23 * * *", "false", "Muokkaa"]
	]);
});

test("Missing alarms, actions and schedules show a message", async () => {
	renderManagement(
		"/system/devices/standalone/measurements/temperature/alarms/3"
	);
	expect(await screen.findByText("Hälytystä ei löytynyt.")).toBeTruthy();
	goBack();
	expect(
		screen.getByRole("heading", { level: 2, name: /Temperature/ })
	).toBeTruthy();
});

test("Measurement edit handles a missing measurement", async () => {
	renderManagement("/system/devices/standalone/measurements/missing/edit");
	expect(await screen.findByText("Mittapistettä ei löytynyt.")).toBeTruthy();
	goBack();
	expect(screen.getByRole("heading", { name: "Mittapisteet" })).toBeTruthy();
});

test("Device pages show an error when device types cannot be loaded", async () => {
	mockGetDeviceTypes.mockRejectedValueOnce(new Error("failed"));
	renderManagement("/system/devices/standalone");
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Laitetyyppien lataaminen epäonnistui."
	);
});

test("Devices of an unknown device type show an error and cannot select measurements", async () => {
	await renderDevicePage(
		"/system/devices/standalone",
		[],
		[{ ...managementDevice, type: DeviceType.Doorbell }]
	);
	expect(screen.getByRole("alert").textContent).toBe(
		"Tuntematon laitetyyppi Doorbell."
	);
	expect(
		screen.getByRole<HTMLButtonElement>("button", {
			name: "Valitse mittapisteet"
		}).disabled
	).toBe(true);
});

test("Device view returns to alarms when opened from alarms", () => {
	renderManagement(["/alarms", "/devices/standalone"]);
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
		fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));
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

test("Back returns through the screens in the order they were opened", () => {
	renderManagement("/assets/house", [
		managementAsset("root", ["house"]),
		{ ...managementAsset("house"), links: ["room"] },
		{ ...managementAsset("room"), deviceIds: [managementDevice.id] }
	]);
	const heading = () => screen.getByRole("heading", { level: 2 }).textContent;
	const openRow = (name: RegExp) => {
		fireEvent.click(
			within(screen.getByRole("row", { name })).getByRole("button")
		);
	};
	fireEvent.click(screen.getByText("room"));
	openRow(/Kohteet/);
	expect(heading()).toContain(managementDevice.name);

	// The asset is not below the device in the asset tree.
	fireEvent.click(screen.getByRole("button", { name: "Avaa kohde room" }));
	expect(heading()).toContain("room");

	goBack();
	expect(
		screen.getByRole("button", { name: "Avaa kohde room" })
	).toBeTruthy();
	goBack();
	expect(heading()).toContain("room");
	goBack();
	expect(heading()).toContain("house");
});

test("Back from a missing asset opened directly goes to its parent", () => {
	renderManagement("/assets/house/missing");
	expect(screen.getByText("Kohdetta ei löytynyt.")).toBeTruthy();
	goBack();
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"root"
	);
});

test.each([
	["/system/assets", "Ei kohteita."],
	["/system/assets/missing", "Kohdetta ei löytynyt."],
	["/system/devices", "Ei laitteita."],
	["/system/devices/missing", "Laitetta ei löytynyt."],
	["/system/assets/missing/delete", "Kohdetta ei löytynyt."],
	["/system/devices/missing/delete", "Laitetta ei löytynyt."],
	["/devices/missing", "Laitetta ei löytynyt."]
])(
	"Management handles empty or missing records at %s",
	async (path, message) => {
		renderManagement(path, [], []);
		expect(await screen.findByText(message)).toBeTruthy();
		expect(screen.getByRole("button", { name: "Takaisin" })).toBeTruthy();
	}
);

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

function renderRoutes(initialEntry: string, failedIntegrations: string[] = []) {
	return render(
		<AppContext.Provider value={{ connected: true, failedIntegrations }}>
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
					<Route
						path="/system/services/:name"
						element={<Service />}
					/>
					<Route
						path="/system/integrations"
						element={<Integration />}
					/>
				</Routes>
			</MemoryRouter>
		</AppContext.Provider>
	);
}

beforeEach(() => {
	mockGetSystemStats.mockReset();
	mockGetIntegration.mockReset();
	mockGetService.mockReset();
	mockGetLogs.mockReset();
	mockGetDeviceTypes.mockReset();
	mockGetDeviceTypes.mockResolvedValue(testDeviceTypes);
	mockSaveAssetsConfig.mockReset();
	mockSaveAssetsConfig.mockResolvedValue(undefined);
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
	expect(screen.getByRole("button", { name: "Avaa mittarit" })).toBeTruthy();
	expect(screen.getByText("Shelly Integration")).toBeTruthy();
	expect(screen.getByText("Data Service")).toBeTruthy();
	expect(container.querySelectorAll(".grid-item")).toHaveLength(5);
	expect(
		Array.from(container.querySelectorAll(".grid-item h3")).map((heading) =>
			heading.textContent.trim()
		)
	).toEqual([
		"Palvelin",
		"Kohteiden hallinta",
		"Käyttäjien hallinta",
		"Integraatiot",
		"Palvelut"
	]);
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

test("System marks integrations that failed to start", async () => {
	mockGetSystemStats.mockResolvedValueOnce({
		...systemStats,
		integrations: ["ShellyIntegration", "OpenWeatherIntegration"]
	});
	renderRoutes("/system", ["OpenWeatherIntegration"]);

	const failed = await screen.findByText("Open Weather Integration");
	expect(failed.closest("th")?.className).toContain("danger-text");
	expect(
		screen.getByText("Shelly Integration").closest("th")?.className
	).not.toContain("danger-text");
	expect(
		screen.getByRole("heading", { level: 3, name: "Integraatiot" })
			.className
	).toContain("danger");
});

test("Integration shows its status and marks a failed start", async () => {
	mockGetIntegration.mockResolvedValueOnce({
		name: "OpenWeatherIntegration",
		parameters: [
			{ name: "Status", value: "Failed to start: Network down" },
			{ name: "Location", value: "Helsinki" }
		]
	});
	renderRoutes("/system/integrations/OpenWeatherIntegration", [
		"OpenWeatherIntegration"
	]);

	const status = await screen.findByText("Failed to start: Network down");
	expect(status.closest("td")?.className).toContain("danger-text");
	expect(screen.getByText("Helsinki").closest("td")?.className).not.toContain(
		"danger-text"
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
	fireEvent.click(screen.getByRole("button", { name: "Näytä taso info" }));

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
	fireEvent.click(screen.getByRole("button", { name: "Näytä taso info" }));
	fireEvent.click(screen.getByRole("button", { name: "Näytä taso warn" }));
	fireEvent.click(screen.getByRole("button", { name: "Näytä taso error" }));

	expect(
		await screen.findByText("Valitse vähintään yksi lokitaso.")
	).toBeTruthy();
});

test("The management views are shown in English", async () => {
	await i18next.changeLanguage("en");
	const { container } = renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		managementAsset("house")
	]);

	expect(screen.getByLabelText("Name")).toBeTruthy();
	expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "Select sub-assets" })
	).toBeTruthy();
	fireEvent.mouseOver(
		screen.getByRole("button", { name: "Delete" }).closest("span") ??
			container
	);
	expect(
		await screen.findByText(
			"The asset cannot be deleted because it is a sub-asset of: root."
		)
	).toBeTruthy();
	expect(container.textContent).not.toMatch(/[äö]/);
});

test("The alarm form is shown in English", async () => {
	await i18next.changeLanguage("en");
	renderManagement("/system/devices/standalone");
	fireEvent.click(
		await screen.findByRole("button", {
			name: "Edit measurement Temperature"
		})
	);
	fireEvent.click(screen.getByRole("button", { name: "Add alarm" }));
	fireEvent.click(screen.getByRole("button", { name: "Accept" }));

	expect(screen.getByRole("alert").textContent).toBe("Name is required.");
	expect(screen.getByText("Upper limit")).toBeTruthy();
});
