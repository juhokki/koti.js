import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AnalyticsState } from "../../../../shared/api";
import AnalyticsApi from "../../api/AnalyticsApi";
import ManagementHeader from "../common/ManagementHeader";
import Chat from "./Chat";
import Findings from "./Findings";

const REFRESH_INTERVAL_MS = 60_000;
const CHECKING_REFRESH_INTERVAL_MS = 3000;

export default function Analytics() {
	const { t } = useTranslation();
	const [state, setState] = useState<AnalyticsState>();
	const [error, setError] = useState(false);
	const [checkError, setCheckError] = useState(false);
	const checking = state?.checking ?? false;

	useEffect(() => {
		let active = true;
		const load = () => {
			AnalyticsApi.getState()
				.then((state) => {
					if (active) {
						setState(state);
						setError(false);
					}
				})
				.catch((e: unknown) => {
					console.log(e);
					if (active) {
						// The findings loaded earlier stay.
						setError(true);
					}
				});
		};

		load();
		const interval = window.setInterval(
			load,
			checking ? CHECKING_REFRESH_INTERVAL_MS : REFRESH_INTERVAL_MS
		);

		return () => {
			active = false;
			window.clearInterval(interval);
		};
	}, [checking]);

	const startCheck = () => {
		setCheckError(false);
		AnalyticsApi.startCheck()
			.then(() => {
				setState((state) => state && { ...state, checking: true });
			})
			.catch((e: unknown) => {
				console.log(e);
				setCheckError(true);
			});
	};

	return (
		<section>
			<ManagementHeader
				icon="insights"
				title={t("analytics.title")}
				backPath="/"
			/>
			<section className="content">
				{error && (
					<div role="alert" className="message error">
						{t("common.fetchFailed")}
					</div>
				)}
				{!state && !error && (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				)}
				{state && (
					<div className="grid">
						{state.configured ? (
							<>
								<Chat />
								<Findings
									state={state}
									error={checkError}
									onCheck={startCheck}
								/>
							</>
						) : (
							<div className="grid-item full-width centered">
								{t("analytics.notConfigured")}
							</div>
						)}
					</div>
				)}
			</section>
		</section>
	);
}
