import {
	act,
	cleanup,
	fireEvent,
	render,
	screen
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { MetricsSample } from "../../../../shared/api";
import Metrics from "../../../src/components/system/Metrics";
import { getPoints } from "../../../src/components/system/MetricsChart";

const mockGetMetrics = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/MetricsApi", () => ({
	default: { getMetrics: mockGetMetrics }
}));
vi.mock("react-chartjs-2", () => ({
	Line: (props: { "aria-label": string; data: { datasets: unknown[] } }) => (
		<div
			role="img"
			aria-label={props["aria-label"]}
			data-series={props.data.datasets.length}
		/>
	)
}));

const MINUTE_MS = 60_000;

function createSample(minute: number, changes: Partial<MetricsSample> = {}) {
	return {
		time: minute * MINUTE_MS,
		cpu: 1.25,
		load: 0.5,
		processMemory: 150 * 1024 * 1024,
		systemMemory: 40,
		freeDisk: 60,
		incomingValues: 1234,
		waitingValues: 0,
		requests: 20,
		failedRequests: 3,
		responseTime: null,
		connections: 2,
		warnings: 5,
		errors: 7,
		...changes
	} satisfies MetricsSample;
}

function renderMetrics() {
	render(
		<MemoryRouter initialEntries={["/system", "/system/metrics"]}>
			<Routes>
				<Route path="/system" element={<p>System view</p>} />
				<Route path="/system/metrics" element={<Metrics />} />
			</Routes>
		</MemoryRouter>
	);
}

const getValues = (title: string) =>
	screen.getByRole("heading", { level: 4, name: title }).nextElementSibling
		?.textContent;

beforeEach(() => {
	mockGetMetrics.mockReset();
	vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

test("Shows the latest values and a chart of each metric", async () => {
	mockGetMetrics.mockResolvedValue([
		createSample(0, { requests: 99 }),
		createSample(1)
	]);
	renderMetrics();

	expect(await screen.findAllByRole("img")).toHaveLength(11);
	expect(
		screen
			.getAllByRole("heading", { level: 3 })
			.map((heading) => heading.querySelector("span + span")?.textContent)
	).toEqual(["Palvelin", "Mittausarvot", "Yhteydet", "Loki"]);
	expect(getValues("Suoritinkäyttö")).toBe("1,3 %");
	expect(getValues("Muistinkäyttö")).toBe("150 MB");
	expect(getValues("Keskimääräinen vastausaika")).toBe("–");
	expect(getValues("Pyynnöt minuutissa")).toBe("Kaikki20Epäonnistuneet3");
	expect(getValues("Lokimerkinnät minuutissa")).toBe("Varoitukset5Virheet7");
	expect(
		screen
			.getByRole("img", {
				name: "Pyynnöt minuutissa, viimeiset 24 tuntia"
			})
			.getAttribute("data-series")
	).toBe("2");

	fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));
	expect(screen.getByText("System view")).toBeTruthy();
});

test("Tells that data is being collected before there are two samples", async () => {
	mockGetMetrics.mockResolvedValue([createSample(0)]);
	renderMetrics();

	expect(await screen.findByText(/Tietoja kerätään/)).toBeTruthy();
	expect(screen.queryByRole("img")).toBeNull();
});

test("Shows an error when the metrics cannot be loaded", async () => {
	mockGetMetrics.mockRejectedValue(new Error("offline"));
	renderMetrics();

	expect((await screen.findByRole("alert")).textContent).toBe(
		"Tietojen hakeminen ei onnistunut."
	);
	expect(screen.queryByRole("img")).toBeNull();
});

test("Refreshes every minute and keeps the charts when that fails", async () => {
	vi.useFakeTimers();
	const advance = (ms: number) =>
		act(async () => {
			await vi.advanceTimersByTimeAsync(ms);
		});
	const samples = [createSample(0), createSample(1)];
	mockGetMetrics
		.mockResolvedValueOnce(samples)
		.mockRejectedValueOnce(new Error("offline"))
		.mockResolvedValue([...samples, createSample(2, { connections: 9 })]);
	renderMetrics();
	await advance(0);
	expect(getValues("Avoimet selainyhteydet")).toBe("2");

	await advance(MINUTE_MS);
	expect(screen.getByRole("alert")).toBeTruthy();
	expect(getValues("Avoimet selainyhteydet")).toBe("2");

	await advance(MINUTE_MS);
	expect(screen.queryByRole("alert")).toBeNull();
	expect(getValues("Avoimet selainyhteydet")).toBe("9");

	cleanup();
	await advance(5 * MINUTE_MS);
	expect(mockGetMetrics).toHaveBeenCalledTimes(3);
});

test("A pause in the samples and a missing value are gaps", () => {
	const samples = [
		createSample(0),
		createSample(1, { cpu: null }),
		createSample(2),
		createSample(10)
	];

	expect(
		getPoints(samples, ({ cpu }) => cpu).map(({ x, y }) => [
			x / MINUTE_MS,
			y
		])
	).toEqual([
		[0, 1.25],
		[1, null],
		[2, 1.25],
		[expect.closeTo(2, 3), null],
		[10, 1.25]
	]);
});
