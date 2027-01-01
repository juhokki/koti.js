import type { MetricsSample } from "../../../../shared/api.ts";

export const MAX_SAMPLES = 24 * 60;

/** Keeps the latest samples in memory, a day of them. */
export class MetricBuffer {
	private samples: MetricsSample[] = [];

	add(sample: MetricsSample): void {
		this.samples.push(sample);

		if (this.samples.length > MAX_SAMPLES) {
			this.samples.shift();
		}
	}

	// Oldest first.
	getAll(): MetricsSample[] {
		return this.samples;
	}

	clear(): void {
		this.samples = [];
	}
}

// Shared, as saving devices or assets creates all services again.
export const metricBuffer = new MetricBuffer();
