import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Icon from "@mui/material/Icon";
import type { MetricsSample } from "../../../../shared/api";
import MetricsApi from "../../api/MetricsApi";
import ManagementHeader from "../common/ManagementHeader";
import MetricsChart, { type MetricsSeries } from "./MetricsChart";

// The server takes a new sample every minute.
const REFRESH_INTERVAL_MS = 60_000;
const BYTES_IN_MEGABYTE = 1024 * 1024;

interface Chart {
	title: string;
	unit?: string;
	max?: number;
	series: MetricsSeries[];
}

interface ChartGroup {
	title: string;
	icon: string;
	charts: Chart[];
}

function useChartGroups(): ChartGroup[] {
	const { t } = useTranslation();

	return useMemo(() => {
		const chart = (
			title: string,
			getValue: MetricsSeries["getValue"],
			options: Pick<Chart, "unit" | "max"> = {}
		): Chart => ({
			title,
			series: [{ label: title, getValue }],
			...options
		});

		return [
			{
				title: t("system.server"),
				icon: "memory",
				charts: [
					chart(t("metrics.cpu"), ({ cpu }) => cpu, { unit: "%" }),
					chart(t("metrics.load"), ({ load }) => load),
					chart(
						t("metrics.processMemory"),
						({ processMemory }) =>
							Math.round(processMemory / BYTES_IN_MEGABYTE),
						{ unit: "MB" }
					),
					chart(
						t("metrics.systemMemory"),
						({ systemMemory }) => systemMemory,
						{ unit: "%", max: 100 }
					),
					chart(t("system.freeDisk"), ({ freeDisk }) => freeDisk, {
						unit: "%",
						max: 100
					})
				]
			},
			{
				title: t("metrics.data"),
				icon: "storage",
				charts: [
					chart(
						t("metrics.incomingValues"),
						({ incomingValues }) => incomingValues
					),
					chart(
						t("metrics.waitingValues"),
						({ waitingValues }) => waitingValues
					)
				]
			},
			{
				title: t("metrics.connections"),
				icon: "lan",
				charts: [
					{
						title: t("metrics.requests"),
						series: [
							{
								label: t("metrics.allRequests"),
								getValue: ({ requests }) => requests
							},
							{
								label: t("metrics.failedRequests"),
								getValue: ({ failedRequests }) => failedRequests
							}
						]
					},
					chart(
						t("metrics.responseTime"),
						({ responseTime }) => responseTime,
						{ unit: "ms" }
					),
					chart(
						t("metrics.openConnections"),
						({ connections }) => connections
					)
				]
			},
			{
				title: t("logs.title"),
				icon: "feed",
				charts: [
					{
						title: t("metrics.logEntries"),
						series: [
							{
								label: t("metrics.warnings"),
								getValue: ({ warnings }) => warnings
							},
							{
								label: t("metrics.errors"),
								getValue: ({ errors }) => errors
							}
						]
					}
				]
			}
		];
	}, [t]);
}

// State of the server during the last 24 hours.
export default function Metrics() {
	const { t } = useTranslation();
	const groups = useChartGroups();
	const [samples, setSamples] = useState<MetricsSample[]>();
	const [error, setError] = useState(false);

	useEffect(() => {
		let active = true;
		const load = () => {
			MetricsApi.getMetrics()
				.then((samples) => {
					if (active) {
						setSamples(samples);
						setError(false);
					}
				})
				.catch((e: unknown) => {
					console.log(e);
					if (active) {
						// The charts loaded earlier stay.
						setError(true);
					}
				});
		};

		load();
		const interval = window.setInterval(load, REFRESH_INTERVAL_MS);

		return () => {
			active = false;
			window.clearInterval(interval);
		};
	}, []);

	return (
		<section>
			<ManagementHeader
				icon="show_chart"
				title={t("metrics.title")}
				backPath="/system"
			/>
			<section className="content">
				{error && (
					<div role="alert" className="message error">
						{t("common.fetchFailed")}
					</div>
				)}
				{!samples && !error && (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				)}
				{samples && samples.length < 2 && (
					<div className="grid">
						<div className="grid-item full-width centered">
							{t("metrics.collecting")}
						</div>
					</div>
				)}
				{samples && samples.length >= 2 && (
					<div className="grid">
						{groups.map(({ title, icon, charts }) => (
							<div key={title} className="grid-item full-width">
								<h3 className="centered underline">
									<Icon>{icon}</Icon>
									<span>{title}</span>
								</h3>
								<div className="metrics">
									{charts.map((chart) => (
										<MetricsChart
											key={chart.title}
											{...chart}
											samples={samples}
										/>
									))}
								</div>
							</div>
						))}
					</div>
				)}
			</section>
		</section>
	);
}
