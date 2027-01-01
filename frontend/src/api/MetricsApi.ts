import type { MetricsSample, MetricsState } from "../../../shared/api";
import AuthUtil from "../util/AuthUtil";

class MetricsApi {
	// Oldest first.
	async getMetrics(): Promise<MetricsSample[]> {
		const response = await fetch("/api/system/metrics", {
			headers: { Authorization: AuthUtil.buildAuthorization() }
		});

		if (!response.ok) {
			throw new Error(
				`Failed to fetch metrics: ${String(response.status)}`
			);
		}

		return ((await response.json()) as MetricsState).samples;
	}
}

export default new MetricsApi();
