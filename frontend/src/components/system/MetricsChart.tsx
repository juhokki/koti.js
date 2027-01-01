import type { ChartOptions } from "chart.js";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Line } from "react-chartjs-2";
import type { MetricsSample } from "../../../../shared/api";
import { getDateLocale } from "../../i18n";
import { applyChartDefaults } from "../../util/ChartUtil";
import CssUtil from "../../util/CssUtil";

// Samples are a minute apart. A longer pause is a gap in the chart.
const MAX_SAMPLE_DISTANCE_MS = 2.5 * 60_000;
const TIME_FORMAT = "HH:mm";
// Told apart also by the color blind. The second one is for failures.
const COLORS = ["--chart-color", "--chart-failure-color"];

export interface MetricsSeries {
	label: string;
	getValue: (sample: MetricsSample) => number | null;
}

interface MetricsChartProps {
	title: string;
	// One or two.
	series: MetricsSeries[];
	unit?: string;
	// The top of the axis, by default from the values.
	max?: number;
	samples: MetricsSample[];
}

// Expects samples sorted by time.
export function getPoints(
	samples: MetricsSample[],
	getValue: MetricsSeries["getValue"]
): { x: number; y: number | null }[] {
	return samples.flatMap((sample, index) => {
		const previous = samples[index - 1];
		const point = { x: sample.time, y: getValue(sample) };

		return previous && sample.time - previous.time > MAX_SAMPLE_DISTANCE_MS
			? [{ x: previous.time + 1, y: null }, point]
			: [point];
	});
}

export default function MetricsChart({
	title,
	series,
	unit = "",
	max,
	samples
}: MetricsChartProps) {
	const { t, i18n } = useTranslation();
	const locale = getDateLocale(i18n.language);
	const format = (value: number | null | undefined) =>
		value === null || value === undefined
			? "–"
			: `${value.toLocaleString(locale, { maximumFractionDigits: 1 })} ${unit}`.trim();
	const latest = samples[samples.length - 1];
	const latestValues = series.map(({ label, getValue }, index) => ({
		label,
		color: `var(${COLORS[index] ?? ""})`,
		value: format(latest && getValue(latest))
	}));

	applyChartDefaults();

	const data = useMemo(
		() => ({
			datasets: series.map(({ label, getValue }, index) => {
				const color = CssUtil.getVar(COLORS[index] ?? "");

				return {
					label,
					data: getPoints(samples, getValue),
					borderColor: color,
					backgroundColor: color,
					borderWidth: 2,
					// The last one is drawn on top, so that failures are seen.
					order: series.length - index,
					pointRadius: 0,
					pointHoverRadius: 4
				};
			})
		}),
		[samples, series]
	);

	const spacing = CssUtil.getVarInt("--spacing");
	const options: ChartOptions<"line"> = {
		locale,
		animation: false,
		maintainAspectRatio: false,
		// The tooltip has the values of the nearest time, also away from the
		// lines.
		interaction: { mode: "index", intersect: false },
		plugins: {
			tooltip: {
				backgroundColor: CssUtil.getVar("--background-color"),
				padding: spacing,
				boxPadding: spacing,
				callbacks: {
					label: ({ dataset, parsed }) =>
						series.length > 1
							? `${dataset.label ?? ""}: ${format(parsed.y)}`
							: format(parsed.y)
				}
			}
		},
		scales: {
			y: {
				beginAtZero: true,
				...(max !== undefined && { max }),
				ticks: { maxTicksLimit: 5, padding: spacing }
			},
			x: {
				type: "time",
				ticks: { maxTicksLimit: 5, maxRotation: 0, padding: spacing },
				time: {
					tooltipFormat: TIME_FORMAT,
					displayFormats: { minute: TIME_FORMAT, hour: TIME_FORMAT }
				}
			}
		}
	};

	return (
		<div className="metric">
			<h4>{title}</h4>
			<div className="metric-values">
				{latestValues.map(({ label, color, value }) => (
					<div key={label}>
						{series.length > 1 && (
							<>
								<span
									className="metric-key"
									style={{ backgroundColor: color }}
								></span>
								<span>{label}</span>
							</>
						)}
						<strong>{value}</strong>
					</div>
				))}
			</div>
			<div className="metric-chart">
				<Line
					options={options}
					data={data}
					role="img"
					aria-label={t("metrics.chart", { name: title })}
				/>
			</div>
		</div>
	);
}
