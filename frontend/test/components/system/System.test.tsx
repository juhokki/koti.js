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
import AssetManagement from "../../../src/components/system/AssetManagement";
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
import TreeList from "../../../src/components/common/TreeList";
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
								path="/system/assets/:assetId?"
								element={<AssetManagement />}
							/>
							<Route
								path="/system/devices/:deviceId?"
								element={<DeviceManagement />}
							>
								<Route index element={<DeviceEdit />} />
								<Route
									path="measurements/new"
									element={<MeasurementEdit />}
								/>
								<Route
									path="measurements/:measurementId/edit"
									element={<MeasurementEdit />}
								/>
								<Route
									path="measurements/:measurementId/delete"
									element={<MeasurementDelete />}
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

test("TreeList renders all descendants and accessible links without expansion controls", () => {
	render(
		<MemoryRouter>
			<TreeList
				label="Sample tree"
				nodes={[
					{
						id: "group",
						label: "Group",
						children: [
							{
								id: "parent",
								label: "Parent",
								to: "/parent",
								children: [
									{ id: "leaf", label: "Leaf", to: "/leaf" }
								]
							}
						]
					}
				]}
			/>
		</MemoryRouter>
	);
	expect(
		screen.getByRole("navigation", { name: "Sample tree" })
	).toBeTruthy();
	expect(screen.getByRole("link", { name: "Parent" })).toBeTruthy();
	expect(
		screen.getByRole("link", { name: "Leaf" }).getAttribute("href")
	).toBe("/leaf");
	expect(screen.queryByRole("link", { name: "Group" })).toBeNull();
	expect(screen.queryByRole("button")).toBeNull();
});

test("Asset management shows all root descendants and navigates to details and back", () => {
	renderManagement("/system/assets");
	expect(screen.queryByRole("link", { name: /root/ })).toBeNull();
	expect(screen.getByText("root")).toBeTruthy();
	expect(screen.getAllByRole("link", { name: /kitchen/ })).toHaveLength(2);
	expect(screen.queryByText("unlinked")).toBeNull();
	fireEvent.click(screen.getByRole("link", { name: /house/ }));
	expect(screen.getByText("ID")).toBeTruthy();
	expect(screen.queryByRole("navigation", { name: "Kohteet" })).toBeNull();
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(screen.getAllByRole("link", { name: /kitchen/ })).toHaveLength(2);
});

test("Asset management guards cycles and skips missing linked assets", () => {
	renderManagement("/system/assets", [
		managementAsset("root", ["child", "missing"]),
		managementAsset("child", ["root"])
	]);
	expect(screen.queryByRole("link", { name: /root/ })).toBeNull();
	expect(screen.getAllByText("root")).toHaveLength(1);
	expect(screen.getByRole("link", { name: /child/ })).toBeTruthy();
	expect(screen.queryByText("missing")).toBeNull();
});

test("Asset forms resolve assigned device and summary IDs", () => {
	renderManagement("/system/assets/root", [
		{
			...managementAsset("root"),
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
		}
	]);
	expect(screen.getByLabelText<HTMLInputElement>("Näyttönimi").value).toBe(
		"Kitchen reading"
	);
	expect(screen.getByLabelText<HTMLSelectElement>("Laite").value).toBe(
		managementDevice.id
	);
	expect(
		Array.from(
			screen.getByLabelText<HTMLSelectElement>("Mittaukset")
				.selectedOptions,
			(option) => option.value
		)
	).toEqual(["temperature"]);
	expect(
		Array.from(
			screen.getByLabelText<HTMLSelectElement>("Laitteet")
				.selectedOptions,
			(option) => option.value
		)
	).toEqual([managementDevice.id]);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Device tree groups all devices by integration and selects standalone details", () => {
	const shellyDevice = {
		...managementDevice,
		id: "shelly",
		name: "Shelly sensor",
		type: DeviceType.ShellyIntegration
	};
	renderManagement("/system/devices", [], [shellyDevice, managementDevice]);
	expect(screen.getByText("Rest Api Integration")).toBeTruthy();
	expect(screen.getByText("Shelly Integration")).toBeTruthy();
	expect(screen.getByRole("link", { name: /Shelly sensor/ })).toBeTruthy();
	expect(
		screen
			.getByRole("link", { name: /Standalone sensor/ })
			.getAttribute("href")
	).toBe("/system/devices/standalone");
	fireEvent.click(screen.getByRole("link", { name: /Standalone sensor/ }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		managementDevice.name
	);
	expect(screen.queryByText("online")).toBeNull();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(screen.getByRole("navigation", { name: "Laitteet" })).toBeTruthy();
});

test("Device form edits a local draft without enabling Save or exposing operational controls", () => {
	renderManagement("/system/devices/standalone");
	for (const name of ["Tiedot", "Mittapisteet"]) {
		expect(
			screen
				.getByRole("heading", { name })
				.closest("section")
				?.classList.contains("full-width")
		).toBe(true);
	}
	const save = screen.getByRole<HTMLButtonElement>("button", {
		name: "Tallenna"
	});
	expect(screen.getByLabelText<HTMLInputElement>("ID").readOnly).toBe(true);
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
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	fireEvent.click(screen.getByRole("link", { name: /Standalone sensor/ }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		managementDevice.name
	);
});

test("Device measurement additions return to the same draft with parent changes intact", () => {
	renderManagement("/system/devices/standalone");
	expect(screen.getByRole("heading", { name: "Tiedot" })).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Mittapisteet" })).toBeTruthy();
	expect(screen.getByRole("table")).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Uusi mittapiste" }));
	expect(screen.getByRole("heading", { level: 2 }).textContent).toContain(
		"Uusi mittapiste"
	);
	fireEvent.change(screen.getByLabelText("ID"), {
		target: { value: "humidity" }
	});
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
	fireEvent.click(screen.getByRole("checkbox", { name: "Ohjattava" }));
	fireEvent.click(screen.getByRole("button", { name: "Käytä muutokset" }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(
		screen.getByRole("row", { name: /humidity Humidity number %/ })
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
		screen.getByRole<HTMLInputElement>("checkbox", { name: "Ohjattava" })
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
			.closest("section")
			?.classList.contains("full-width")
	).toBe(true);
	expect(screen.getByLabelText<HTMLInputElement>("ID").readOnly).toBe(true);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft temperature" }
	});
	fireEvent.change(screen.getByLabelText("Yksikkö"), {
		target: { value: "F" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Käytä muutokset" }));
	expect(
		screen.getByRole("row", { name: /Draft temperature number F/ })
	).toBeTruthy();
	expect(managementDevice.measurements[0]?.name).toBe("Temperature");
	expect(managementDevice.measurements[0]?.unit).toBe("C");
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	fireEvent.click(screen.getByRole("link", { name: /Standalone sensor/ }));
	expect(
		screen.getByRole("button", {
			name: "Muokkaa mittapistettä Temperature"
		})
	).toBeTruthy();
});

test.each(["new", "temperature/edit"])(
	"Cancelling measurement %s leaves the device draft intact",
	(suffix) => {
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
		fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
		expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
			"Draft device"
		);
		expect(screen.queryByText("Discard me")).toBeNull();
		expect(screen.getAllByRole("row")).toHaveLength(2);
	}
);

test("Measurement deletion uses a confirmation page and only affects the local draft", () => {
	renderManagement("/system/devices/standalone");
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft device" }
	});
	fireEvent.click(
		screen.getByRole("button", { name: "Poista mittapiste Temperature" })
	);
	expect(
		screen.getByText("Haluatko varmasti poistaa mittapisteen Temperature?")
	).toBeTruthy();
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(managementDevice.measurements).toHaveLength(1);
	fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(
		screen.getByRole("button", { name: "Poista mittapiste Temperature" })
	).toBeTruthy();
	fireEvent.click(
		screen.getByRole("button", { name: "Poista mittapiste Temperature" })
	);
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect(screen.getByText("Ei mittapisteitä.")).toBeTruthy();
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft device"
	);
	expect(managementDevice.measurements).toHaveLength(1);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Measurement delete confirmation supports direct links and back navigation", () => {
	renderManagement(
		"/system/devices/standalone/measurements/temperature/delete"
	);
	expect(
		screen
			.getByRole("heading", { name: "Vahvista poisto" })
			.closest("section")
			?.classList.contains("full-width")
	).toBe(true);
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(
		screen.getByRole("button", { name: "Poista mittapiste Temperature" })
	).toBeTruthy();
});

test("Measurement delete handles missing measurements without a delete action", () => {
	renderManagement("/system/devices/standalone/measurements/missing/delete");
	expect(screen.getByText("Mittapistettä ei löytynyt.")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(screen.getByRole("table")).toBeTruthy();
});

test("Measurement form rejects duplicate IDs and invalid ranges or steps", () => {
	renderManagement("/system/devices/standalone/measurements/new");
	fireEvent.change(screen.getByLabelText("ID"), {
		target: { value: "temperature" }
	});
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "New measurement" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Käytä muutokset" }));
	expect(screen.getByRole("alert").textContent).toBe(
		"Mittapisteen ID on jo käytössä."
	);
	fireEvent.change(screen.getByLabelText("ID"), { target: { value: "new" } });
	fireEvent.change(screen.getByLabelText("Minimi"), {
		target: { value: "10" }
	});
	fireEvent.change(screen.getByLabelText("Maksimi"), {
		target: { value: "0" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Käytä muutokset" }));
	expect(screen.getByRole("alert").textContent).toBe(
		"Tarkista minimi ja maksimi."
	);
	fireEvent.change(screen.getByLabelText("Maksimi"), {
		target: { value: "20" }
	});
	fireEvent.change(screen.getByLabelText("Askeleet"), {
		target: { value: "1,,3" }
	});
	fireEvent.click(screen.getByRole("button", { name: "Käytä muutokset" }));
	expect(screen.getByRole("alert").textContent).toContain(
		"Askelten tulee olla"
	);
	expect(managementDevice.measurements).toHaveLength(1);
});

test("Measurement edit handles a missing measurement", () => {
	renderManagement("/system/devices/standalone/measurements/missing/edit");
	expect(screen.getByText("Mittapistettä ei löytynyt.")).toBeTruthy();
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(screen.getByRole("table")).toBeTruthy();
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
	expect(screen.getByLabelText<HTMLInputElement>("ID").readOnly).toBe(true);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft house" }
	});
	fireEvent.change(screen.getByLabelText("Kuvake"), {
		target: { value: "cottage" }
	});
	const links =
		screen.getByLabelText<HTMLSelectElement>("Linkitetyt kohteet");
	for (const option of links.options) {
		option.selected = false;
	}
	fireEvent.change(links);
	const assignedDevices =
		screen.getByLabelText<HTMLSelectElement>("Laitteet");
	for (const option of assignedDevices.options) {
		option.selected = false;
	}
	fireEvent.change(assignedDevices);
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe(
		"Draft house"
	);
	expect(links.selectedOptions).toHaveLength(0);
	expect(assignedDevices.selectedOptions).toHaveLength(0);
	expect(house.name).toBe("house");
	expect(house.links).toEqual(["kitchen"]);
	expect(house.deviceIds).toEqual([managementDevice.id]);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Asset summary fields edit only the local draft", () => {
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
		[
			managementDevice,
			{
				...managementDevice,
				id: "second",
				name: "Second sensor",
				measurements: []
			}
		]
	);
	fireEvent.change(screen.getByLabelText("Näyttönimi"), {
		target: { value: "Draft reading" }
	});
	fireEvent.change(screen.getByLabelText("Laite"), {
		target: { value: "second" }
	});
	expect(screen.getByLabelText<HTMLInputElement>("Näyttönimi").value).toBe(
		"Draft reading"
	);
	expect(
		screen.getByLabelText<HTMLSelectElement>("Mittaukset").selectedOptions
	).toHaveLength(0);
	expect(asset.summary?.devices[0]?.displayName).toBe("Kitchen reading");
	expect(asset.summary?.devices[0]?.deviceId).toBe(managementDevice.id);
	expect(asset.summary?.devices[0]?.measurementIds).toEqual(["temperature"]);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" })
			.disabled
	).toBe(true);
});

test("Device view returns to alarms when opened from alarms", () => {
	renderManagement("/devices/standalone?from=alarms");
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	expect(screen.getByText("Alarm list")).toBeTruthy();
});

test("Asset management drafts are discarded when returning to the list", () => {
	renderManagement("/system/assets/house", [
		managementAsset("root", ["house"]),
		{ ...managementAsset("house"), deviceIds: [managementDevice.id] }
	]);
	fireEvent.change(screen.getByLabelText("Nimi"), {
		target: { value: "Draft house" }
	});
	fireEvent.click(screen.getByRole("link", { name: "Takaisin" }));
	fireEvent.click(screen.getByRole("link", { name: /house/ }));
	expect(screen.getByLabelText<HTMLInputElement>("Nimi").value).toBe("house");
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

test("Standalone device back links do not accept external destinations", () => {
	renderManagement("/devices/standalone?returnTo=%2F%2Fexample.com");
	expect(
		screen.getByRole("link", { name: "Takaisin" }).getAttribute("href")
	).toBe("/system/devices");
});

test.each([
	["/system/assets", "Juurikohdetta ei löytynyt."],
	["/system/assets/missing", "Kohdetta ei löytynyt."],
	["/system/devices", "Ei laitteita."],
	["/system/devices/missing", "Laitetta ei löytynyt."],
	["/devices/missing", "Laitetta ei löytynyt."]
])("Management handles empty or missing records at %s", (path, message) => {
	renderManagement(path, [], []);
	expect(screen.getByText(message)).toBeTruthy();
	expect(screen.getByRole("link", { name: "Takaisin" })).toBeTruthy();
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
