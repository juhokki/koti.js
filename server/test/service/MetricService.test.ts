import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { MetricsSample } from "../../../shared/api.ts";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import {
	MAX_SAMPLES,
	MetricBuffer,
	metricBuffer
} from "../../src/service/metric/MetricBuffer.js";
import MetricService, {
	SAMPLE_INTERVAL_MS
} from "../../src/service/metric/MetricService.js";
import LogService from "../../src/service/log/LogService.js";
import { LogBuffer } from "../../src/util/log/LogBuffer.js";
import logger from "../../src/util/log/logger.js";

const mockGetDisk = vi.fn();
const mockTakeRequestCounts = vi.fn();
const noRequests = { requests: 0, failedRequests: 0, durationMs: 0 };

const logBuffer = new LogBuffer(10);
const services = new ServiceLocator(
	new Map(
		Object.entries({
			SystemService: { getDisk: mockGetDisk },
			DataService: {
				getIncomingValuesPerMinute: () => 12,
				getWaitingValuesCount: () => 3
			},
			HttpService: {
				takeRequestCounts: mockTakeRequestCounts,
				getConnectionCount: () => 2
			}
		})
	) as unknown as Map<string, ServiceBase>
);
services.set("LogService", new LogService(services, logBuffer));

let service: MetricService;

beforeEach(() => {
	vi.useFakeTimers();
	metricBuffer.clear();
	logBuffer.clear();
	mockGetDisk.mockReset().mockResolvedValue({ size: 200, free: 50 });
	mockTakeRequestCounts.mockReset().mockReturnValue(noRequests);
	service = new MetricService(services);
});

afterEach(async () => {
	await service.stop();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

test("Takes a sample at start and then every minute until stopped", async () => {
	await service.start();
	expect(service.getSamples()).toHaveLength(1);

	await vi.advanceTimersByTimeAsync(2 * SAMPLE_INTERVAL_MS);
	const times = service.getSamples().map(({ time }) => time);
	expect(times).toHaveLength(3);
	expect((times[2] ?? 0) - (times[0] ?? 0)).toBe(2 * SAMPLE_INTERVAL_MS);

	await service.stop();
	await vi.advanceTimersByTimeAsync(2 * SAMPLE_INTERVAL_MS);
	expect(service.getSamples()).toHaveLength(3);
	expect(service.getParameters()).toEqual([
		{ name: "Samples count", value: 3 },
		{ name: "Sample interval (seconds)", value: 60 }
	]);
});

test("Collects metrics of the server and the services", async () => {
	mockTakeRequestCounts.mockReturnValueOnce({
		requests: 4,
		failedRequests: 1,
		durationMs: 50
	});
	logBuffer.add({ level: 40, time: 1, msg: "" });
	logBuffer.add({ level: 50, time: 1, msg: "" });

	await service.start();
	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);

	const [first, second] = service.getSamples();
	expect(first).toMatchObject({
		cpu: null,
		freeDisk: 25,
		incomingValues: 12,
		waitingValues: 3,
		requests: 4,
		failedRequests: 1,
		responseTime: 12.5,
		connections: 2,
		warnings: 1,
		errors: 1
	});
	expect(first?.processMemory).toBeGreaterThan(0);
	expect(first?.systemMemory).toBeGreaterThan(0);
	expect(first?.systemMemory).toBeLessThanOrEqual(100);
	expect(second).toMatchObject({
		cpu: expect.any(Number) as number,
		requests: 0,
		responseTime: null,
		warnings: 0,
		errors: 0
	});
});

test("The CPU use is an average since the previous sample", async () => {
	vi.spyOn(process, "cpuUsage")
		.mockReturnValueOnce({ user: 1_000_000, system: 0 })
		.mockReturnValueOnce({ user: 10_000_000, system: 6_000_000 });

	await service.start();
	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);

	// 15 of 60 seconds.
	expect(service.getSamples()[1]?.cpu).toBe(25);
});

test("A failed disk check keeps the rest of the sample", async () => {
	vi.spyOn(logger, "warn").mockImplementation(() => undefined);
	mockGetDisk.mockRejectedValueOnce(new Error("failed"));

	await service.start();

	expect(service.getSamples()).toEqual([
		expect.objectContaining({ freeDisk: null, incomingValues: 12 })
	]);
});

test("A failure to collect is logged and the next sample is taken", async () => {
	const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
	mockTakeRequestCounts.mockImplementationOnce(() => {
		throw new Error("failed");
	});

	await service.start();
	expect(error).toHaveBeenCalledOnce();
	expect(service.getSamples()).toHaveLength(0);

	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);
	expect(service.getSamples()).toHaveLength(1);
});

test("Samples do not overlap", async () => {
	await service.start();
	let finish: (disk: object) => void = () => undefined;
	mockGetDisk.mockReturnValueOnce(
		new Promise((resolve) => {
			finish = resolve;
		})
	);

	await vi.advanceTimersByTimeAsync(3 * SAMPLE_INTERVAL_MS);
	expect(mockGetDisk).toHaveBeenCalledTimes(2);
	finish({ size: 1, free: 1 });
	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);
	expect(service.getSamples()).toHaveLength(3);
});

test("The history continues after the services are created again", async () => {
	await service.start();
	await service.stop();
	service = new MetricService(services);
	await service.start();

	expect(service.getSamples()).toHaveLength(2);
});

test("Each log entry is counted in one sample, also over a restart", async () => {
	const addError = () => {
		logBuffer.add({ level: 50, time: Date.now() });
	};
	addError();
	await vi.advanceTimersByTimeAsync(1);
	await service.start();
	// At the same millisecond as the first sample.
	addError();
	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);

	await service.stop();
	await vi.advanceTimersByTimeAsync(1000);
	addError();
	addError();
	addError();
	await vi.advanceTimersByTimeAsync(1000);
	service = new MetricService(services);
	await service.start();
	await vi.advanceTimersByTimeAsync(SAMPLE_INTERVAL_MS);

	expect(service.getSamples().map(({ errors }) => errors)).toEqual([
		1, 1, 3, 0
	]);
});

test("Only the samples of a day are kept", () => {
	const buffer = new MetricBuffer();
	for (let time = 0; time <= MAX_SAMPLES; time++) {
		buffer.add({ time } as MetricsSample);
	}

	expect(buffer.getAll()).toHaveLength(1440);
	expect(buffer.getAll()[0]?.time).toBe(1);
});
