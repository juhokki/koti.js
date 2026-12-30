import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DeviceHistory from "../../../src/components/devices/DeviceHistory";
import ValueView from "../../../src/components/devices/ValueView";
import { AssetsContext } from "../../../src/context/AssetsContext";
import {
	ValuesContext,
	ValueContextEmitter
} from "../../../src/context/ValuesContext";
import {
	DeviceOnlineStatus,
	IntegrationType,
	DeviceType,
	MeasurementType
} from "../../../../shared/constants";
import type { Device, Measurement, Value } from "../../../../shared/model";

const mockGetDeviceValues = vi.hoisted(() => vi.fn());
const mockControl = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/ValuesApi", () => ({
	default: {
		getDeviceValues: mockGetDeviceValues,
		control: mockControl
	}
}));

vi.mock("../../../src/components/devices/DeviceChart", async () => {
	const { createElement } =
		await vi.importActual<typeof import("react")>("react");
	return {
		default: ({
			measurement,
			data
		}: {
			measurement: { id: string };
			data: { datasets: { data: unknown[] }[] };
		}) =>
			createElement(
				"div",
				{ "data-testid": `chart-${measurement.id}` },
				String(data.datasets[0]?.data.length ?? 0)
			)
	};
});

const numberMeasurement: Measurement = {
	deviceId: "device-1",
	id: "temperature",
	name: "Temperature",
	type: MeasurementType.Number,
	unit: "C",
	icon: "thermostat",
	controllable: false,
	min: 0,
	max: 40,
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
	measurements: [numberMeasurement],
	onlineStatus: DeviceOnlineStatus.ONLINE
};

beforeEach(() => {
	mockGetDeviceValues.mockReset();
	mockControl.mockReset();
});

function createValue(
	measurementId: string,
	value: string | number | boolean | null,
	time = 1
): Value {
	return { deviceId: device.id, measurementId, value, time };
}

function renderValue(
	measurement: Measurement,
	currentValue?: Value,
	status: DeviceOnlineStatus = DeviceOnlineStatus.ONLINE
) {
	const values = new ValueContextEmitter();
	if (currentValue) {
		values.set(`${device.id}-${measurement.id}`, currentValue);
	}
	return render(
		<ValuesContext.Provider value={{ values }}>
			<ValueView
				device={{ ...device, onlineStatus: status }}
				measurement={measurement}
			/>
		</ValuesContext.Provider>
	);
}

function renderHistory() {
	return render(
		<AssetsContext.Provider value={{ assets: [], devices: [device] }}>
			<MemoryRouter initialEntries={["/devices/device-1/history"]}>
				<Routes>
					<Route
						path="/devices/:deviceId/:section?"
						element={<DeviceHistory />}
					/>
				</Routes>
			</MemoryRouter>
		</AssetsContext.Provider>
	);
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

test("ValueView renders missing, numeric, string, and boolean values", () => {
	renderValue(numberMeasurement);
	expect(screen.getByText("Ei arvoa")).toBeTruthy();
	cleanup();

	renderValue(numberMeasurement, createValue("temperature", 22));
	expect(screen.getByText("22 C")).toBeTruthy();
	cleanup();

	renderValue(
		{ ...numberMeasurement, type: MeasurementType.String, unit: "" },
		createValue("temperature", "ready")
	);
	expect(screen.getByText("ready")).toBeTruthy();
	cleanup();

	renderValue(
		{ ...numberMeasurement, type: MeasurementType.Boolean, unit: "" },
		createValue("temperature", false)
	);
	expect(screen.getByText("Pois")).toBeTruthy();
});

test("ValueView shows a null value as missing", () => {
	renderValue(numberMeasurement, createValue("temperature", null));
	expect(screen.getByText("Ei arvoa")).toBeTruthy();
	cleanup();
	renderValue(
		{ ...numberMeasurement, controllable: true },
		createValue("temperature", null)
	);
	expect(screen.getByText("Ei arvoa")).toBeTruthy();
	expect(screen.queryByRole("slider")).toBeNull();
});

test("Controllable boolean values update on success and retain the old value on failure", async () => {
	const measurement = {
		...numberMeasurement,
		type: MeasurementType.Boolean,
		controllable: true
	};
	mockControl.mockResolvedValueOnce({});
	renderValue(measurement, createValue("temperature", true));
	const input = screen.getByRole<HTMLInputElement>("switch");

	fireEvent.click(input);
	await waitFor(() => {
		expect(input.checked).toBe(false);
	});
	expect(mockControl).toHaveBeenCalledWith("device-1", "temperature", false);

	cleanup();
	const errorLog = vi
		.spyOn(console, "log")
		.mockImplementation(() => undefined);
	mockControl.mockRejectedValueOnce(new Error("offline"));
	renderValue(measurement, createValue("temperature", true));
	const failedInput = screen.getByRole("switch");
	fireEvent.click(failedInput);
	await waitFor(() => {
		expect(mockControl).toHaveBeenLastCalledWith(
			"device-1",
			"temperature",
			false
		);
	});
	await waitFor(() => {
		expect(errorLog).toHaveBeenCalled();
	});
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Ohjaus epäonnistui"
	);
	expect(screen.getByRole<HTMLInputElement>("switch").checked).toBe(true);

	// The next successful control clears the message.
	mockControl.mockResolvedValueOnce(undefined);
	fireEvent.click(screen.getByRole("switch"));
	await waitFor(() => {
		expect(screen.getByRole<HTMLInputElement>("switch").checked).toBe(
			false
		);
	});
	expect(screen.queryByRole("alert")).toBeNull();
});

test("A slider returns to the value of the server when control fails", async () => {
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockControl.mockRejectedValueOnce(new Error("offline"));
	renderValue(
		{ ...numberMeasurement, controllable: true },
		createValue("temperature", 20)
	);

	fireEvent.change(screen.getByRole("slider"), { target: { value: 30 } });

	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(mockControl).toHaveBeenLastCalledWith("device-1", "temperature", 30);
	expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("20");
});

test("Disables a controllable value when its device is offline", () => {
	const measurement = {
		...numberMeasurement,
		type: MeasurementType.Boolean,
		controllable: true
	};
	renderValue(
		measurement,
		createValue("temperature", true),
		DeviceOnlineStatus.OFFLINE
	);

	expect(screen.getByRole("switch").getAttribute("disabled")).not.toBeNull();
});

test("Controllable number sliders use configured steps as marks and bounds", () => {
	const measurement = {
		...numberMeasurement,
		controllable: true,
		min: 0,
		max: 100,
		steps: [10, 20, 30]
	};
	const { container } = renderValue(
		measurement,
		createValue("temperature", 20)
	);
	const slider = screen.getByRole<HTMLInputElement>("slider", {
		name: "Arvon säädin"
	});

	expect(slider.min).toBe("10");
	expect(slider.max).toBe("30");
	expect(container.querySelectorAll(".MuiSlider-mark")).toHaveLength(3);
	expect(container.querySelectorAll(".MuiSlider-markLabel")).toHaveLength(3);
});

test("Controllable number sliders retain min and max without steps", () => {
	const measurement = {
		...numberMeasurement,
		controllable: true
	};
	const { container } = renderValue(
		measurement,
		createValue("temperature", 20)
	);
	const slider = screen.getByRole<HTMLInputElement>("slider", {
		name: "Arvon säädin"
	});

	expect(slider.min).toBe("0");
	expect(slider.max).toBe("40");
	expect(container.querySelectorAll(".MuiSlider-mark")).toHaveLength(0);
});

test("DeviceHistory groups values into charts and changes the week", async () => {
	mockGetDeviceValues.mockResolvedValue([
		createValue("temperature", 18, 10),
		createValue("temperature", 20, 20),
		createValue("humidity", 45, 30)
	]);
	const historyDevice = {
		...device,
		measurements: [
			numberMeasurement,
			{
				...numberMeasurement,
				id: "humidity",
				name: "Humidity",
				icon: "water"
			}
		]
	};
	render(
		<AssetsContext.Provider
			value={{ assets: [], devices: [historyDevice] }}
		>
			<MemoryRouter initialEntries={["/devices/device-1/history"]}>
				<Routes>
					<Route
						path="/devices/:deviceId/:section?"
						element={<DeviceHistory />}
					/>
				</Routes>
			</MemoryRouter>
		</AssetsContext.Provider>
	);

	expect((await screen.findByTestId("chart-temperature")).textContent).toBe(
		"2"
	);
	expect(screen.getByTestId("chart-humidity").textContent).toBe("1");
	expect(mockGetDeviceValues).toHaveBeenCalledWith(
		"device-1",
		expect.any(Number),
		expect.any(Number)
	);
	const initialStart = mockGetDeviceValues.mock.calls[0]?.[1] as number;
	expect(new Date(initialStart).getDay()).toBe(1);
	const expectedPreviousStart = new Date(initialStart);
	expectedPreviousStart.setDate(expectedPreviousStart.getDate() - 7);

	fireEvent.click(screen.getByRole("button", { name: "Edellinen viikko" }));
	await waitFor(() => {
		expect(mockGetDeviceValues).toHaveBeenCalledTimes(2);
	});
	expect(mockGetDeviceValues.mock.calls[1]?.[1]).toBe(
		expectedPreviousStart.getTime()
	);
});

test("DeviceHistory shows empty and failed fetch states", async () => {
	mockGetDeviceValues.mockResolvedValueOnce([]);
	renderHistory();
	expect(
		await screen.findByText("Arvoja ei löytynyt haetulla aikavälillä.")
	).toBeTruthy();

	cleanup();
	const errorLog = vi
		.spyOn(console, "log")
		.mockImplementation(() => undefined);
	mockGetDeviceValues.mockRejectedValueOnce(new Error("offline"));
	renderHistory();
	expect(
		await screen.findByText("Tietojen hakeminen ei onnistunut.")
	).toBeTruthy();
	expect(errorLog).toHaveBeenCalled();
	expect(
		screen.queryByText("Arvoja ei löytynyt haetulla aikavälillä.")
	).toBeNull();
});

test("DeviceHistory leaves out values of removed measurements", async () => {
	mockGetDeviceValues.mockResolvedValueOnce([
		createValue("removed", 1, 10),
		createValue("temperature", 18, 10)
	]);
	renderHistory();

	expect(await screen.findByTestId("chart-temperature")).toBeTruthy();
	expect(screen.queryByTestId("chart-removed")).toBeNull();

	cleanup();
	mockGetDeviceValues.mockResolvedValueOnce([createValue("removed", 1, 10)]);
	renderHistory();
	expect(
		await screen.findByText("Arvoja ei löytynyt haetulla aikavälillä.")
	).toBeTruthy();
});
