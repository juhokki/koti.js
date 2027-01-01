import type { TFunction } from "i18next";
import { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import PeopleIcon from "@mui/icons-material/People";
import ExtensionIcon from "@mui/icons-material/Extension";
import BuildIcon from "@mui/icons-material/Build";
import SettingsIcon from "@mui/icons-material/Settings";
import TimerIcon from "@mui/icons-material/Timer";
import SystemApi from "../../api/SystemApi";
import { SystemState } from "../../../../shared/api";
import { AppContext } from "../../context/AppContext";
import useGoBack from "../../hooks/useGoBack";

function formatUptime(uptime: number, t: TFunction): string {
	const totalSeconds = Math.floor(uptime);
	const days = Math.floor(totalSeconds / 86400);
	const hours = Math.floor((totalSeconds % 86400) / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	const time = [hours, minutes, seconds]
		.map((value) => String(value).padStart(2, "0"))
		.join(":");

	return days > 0 ? t("system.uptimeDays", { days, time }) : time;
}

function formatFreeDiskPercentage(
	free: number,
	size: number,
	t: TFunction
): string {
	if (size <= 0) {
		return t("system.notAvailable");
	}

	return `${String(Math.round((free / size) * 100))} %`;
}

export default function System() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const { failedIntegrations = [] } = useContext(AppContext);

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [stats, setStats] = useState<SystemState>();
	const [uptime, setUptime] = useState<number>();

	useEffect(() => {
		SystemApi.getSystemStats()
			.then((stats) => {
				setLoading(false);
				setStats(stats);
				setUptime(stats.uptime);
			})
			.catch((e: unknown) => {
				setLoading(false);
				setError(true);
				console.log(e);
			});
	}, []);

	useEffect(() => {
		if (stats === undefined) {
			return;
		}

		const interval = window.setInterval(() => {
			setUptime((current) => (current ?? stats.uptime) + 1);
		}, 1000);

		return () => {
			window.clearInterval(interval);
		};
	}, [stats]);

	if (loading) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	if (error || !stats) {
		return (
			<section>
				<section className="header">
					<h2>
						<div className="left">
							<IconAction
								label={t("common.back")}
								onClick={() => {
									goBack("/");
								}}
							>
								<ChevronLeftIcon />
							</IconAction>
						</div>
						<div>
							<SettingsIcon />
							<span>{t("system.title")}</span>
						</div>
						<div className="right"></div>
					</h2>
				</section>
				<section className="content">
					<div className="centered">{t("common.fetchFailed")}</div>
				</section>
			</section>
		);
	}

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack("/");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<SettingsIcon />
						<span>{t("system.title")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					<div className="grid-item">
						<h3 className="centered underline">
							<TimerIcon />
							<span>{t("system.server")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th className="centered">
										<span>{t("system.uptime")}</span>
									</th>
									<td className="centered">
										<span>
											{formatUptime(
												uptime ?? stats.uptime,
												t
											)}
										</span>
									</td>
								</tr>
								<tr>
									<th className="centered">
										<span>{t("system.freeDisk")}</span>
									</th>
									<td className="centered">
										<span>
											{formatFreeDiskPercentage(
												stats.disk.free,
												stats.disk.size,
												t
											)}
										</span>
									</td>
								</tr>
								<tr>
									<th className="centered">
										<span>{t("logs.title")}</span>
									</th>
									<td className="centered">
										<button
											aria-label={t("logs.open")}
											style={{ margin: 0 }}
											onClick={() => {
												Promise.resolve(
													navigate("/system/logs")
												).catch(console.log);
											}}
										>
											{t("common.open")}
										</button>
									</td>
								</tr>
								<tr>
									<th className="centered">
										<span>{t("metrics.title")}</span>
									</th>
									<td className="centered">
										<button
											aria-label={t("metrics.open")}
											style={{ margin: 0 }}
											onClick={() => {
												Promise.resolve(
													navigate("/system/metrics")
												).catch(console.log);
											}}
										>
											{t("common.open")}
										</button>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<div className="grid-item">
						<h3 className="centered underline">
							<AccountTreeIcon />
							<span>{t("system.assetManagement")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>{t("assets.title")}</th>
									<td>
										<button
											type="button"
											style={{ margin: 0 }}
											onClick={() => {
												Promise.resolve(
													navigate("/system/assets")
												).catch(console.log);
											}}
											aria-label={t("system.openAssets")}
										>
											{t("common.open")}
										</button>
									</td>
								</tr>
								<tr>
									<th>{t("devices.title")}</th>
									<td>
										<button
											type="button"
											style={{ margin: 0 }}
											onClick={() => {
												Promise.resolve(
													navigate("/system/devices")
												).catch(console.log);
											}}
											aria-label={t("system.openDevices")}
										>
											{t("common.open")}
										</button>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<div className="grid-item">
						<h3 className="centered underline">
							<PeopleIcon />
							<span>{t("users.management")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>{t("users.title")}</th>
									<td>
										<button
											type="button"
											style={{ margin: 0 }}
											onClick={() => {
												Promise.resolve(
													navigate("/system/users")
												).catch(console.log);
											}}
											aria-label={t("users.open")}
										>
											{t("common.open")}
										</button>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<div className="grid-item">
						<h3
							className={
								failedIntegrations.length > 0
									? "danger centered underline"
									: "centered underline"
							}
						>
							<ExtensionIcon />
							<span>{t("system.integrations")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								{stats.integrations.map((name) => (
									<tr key={name}>
										<th
											className={
												failedIntegrations.includes(
													name
												)
													? "centered danger-text"
													: "centered"
											}
										>
											<span>
												{name.replace(
													/([a-z])([A-Z])/g,
													"$1 $2"
												)}
											</span>
										</th>
										<td className="centered">
											<button
												style={{ margin: 0 }}
												onClick={() => {
													Promise.resolve(
														navigate(
															`/system/integrations/${encodeURIComponent(name)}`
														)
													).catch(console.log);
												}}
											>
												{t("common.open")}
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<div className="grid-item">
						<h3 className="centered underline">
							<BuildIcon />
							<span>{t("system.services")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								{stats.services.map((name) => (
									<tr key={name}>
										<th
											className={
												failedIntegrations.includes(
													name
												)
													? "centered danger-text"
													: "centered"
											}
										>
											<span>
												{name.replace(
													/([a-z])([A-Z])/g,
													"$1 $2"
												)}
											</span>
										</th>
										<td className="centered">
											<button
												style={{ margin: 0 }}
												onClick={() => {
													Promise.resolve(
														navigate(
															`/system/services/${encodeURIComponent(name)}`
														)
													).catch(console.log);
												}}
											>
												{t("common.open")}
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			</section>
		</section>
	);
}
