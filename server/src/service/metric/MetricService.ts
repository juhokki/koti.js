import os from "os";
import type { MetricsSample, Parameter } from "../../../../shared/api.ts";
import logger from "../../util/log/logger.ts";
import ServiceBase from "../ServiceBase.ts";
import { metricBuffer } from "./MetricBuffer.ts";

export const SAMPLE_INTERVAL_MS = 60_000;

function round(value: number) {
	return Math.round(value * 10) / 10;
}

/** Collects metrics of the server and the other services. */
export default class MetricService extends ServiceBase {
	private timer: NodeJS.Timeout | undefined;
	private sampling = false;
	private previousCpu: { time: number; usage: NodeJS.CpuUsage } | undefined;

	override getParameters(): Parameter[] {
		return [
			{ name: "Samples count", value: this.getSamples().length },
			{
				name: "Sample interval (seconds)",
				value: SAMPLE_INTERVAL_MS / 1000
			}
		];
	}

	override async start() {
		this.timer = setInterval(() => {
			void this.sample();
		}, SAMPLE_INTERVAL_MS);

		await this.sample();
	}

	override stop() {
		clearInterval(this.timer);

		return Promise.resolve();
	}

	// Oldest first.
	getSamples(): MetricsSample[] {
		return metricBuffer.getAll();
	}

	// Never rejects. Skipped while the previous sample is still being taken.
	private async sample(): Promise<void> {
		if (this.sampling) {
			return;
		}

		this.sampling = true;

		try {
			metricBuffer.add(await this.createSample());
		} catch (e) {
			logger.error(e, "Failed to collect metrics.");
		} finally {
			this.sampling = false;
		}
	}

	private async createSample(): Promise<MetricsSample> {
		const freeDisk = await this.getFreeDisk();
		const dataService = this.services.getDataService();
		const httpService = this.services.getHttpService();
		const { requests, failedRequests, durationMs } =
			httpService.takeRequestCounts();
		const time = Date.now();
		// Ends just before this sample, as the next one starts from its time.
		const { warnings, errors } = this.services
			.getLogService()
			.getCounts(this.getSamples().at(-1)?.time ?? 0, time - 1);

		return {
			time,
			cpu: this.getCpu(),
			load: round(os.loadavg()[0] ?? 0),
			processMemory: process.memoryUsage.rss(),
			systemMemory: round((1 - os.freemem() / os.totalmem()) * 100),
			freeDisk,
			incomingValues: dataService.getIncomingValuesPerMinute(),
			waitingValues: dataService.getWaitingValuesCount(),
			requests,
			failedRequests,
			responseTime: requests > 0 ? round(durationMs / requests) : null,
			connections: httpService.getConnectionCount(),
			warnings,
			errors
		};
	}

	private async getFreeDisk(): Promise<number | null> {
		try {
			const { size, free } = await this.services
				.getSystemService()
				.getDisk();

			return size > 0 ? round((free / size) * 100) : null;
		} catch (e) {
			logger.warn(e, "Failed to read the disk space for metrics.");
			return null;
		}
	}

	// Average use since the previous sample.
	private getCpu(): number | null {
		const time = performance.now();
		const usage = process.cpuUsage();
		const previous = this.previousCpu;
		this.previousCpu = { time, usage };

		if (!previous || time <= previous.time) {
			return null;
		}

		const usedMs =
			(usage.user +
				usage.system -
				previous.usage.user -
				previous.usage.system) /
			1000;

		return round((usedMs / (time - previous.time)) * 100);
	}
}
