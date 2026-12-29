import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { AlarmsContext } from "../../context/AlarmsContext";
import { timeElapsed } from "../../util/TimeUtil";
import useGoBack from "../../hooks/useGoBack";

const STARTED_AT_COLUMN_MIN_WIDTH = 800;

export default function Alarms() {
	const { t } = useTranslation();
	const [showStartedAt, setShowStartedAt] = useState(
		() => window.innerWidth > STARTED_AT_COLUMN_MIN_WIDTH
	);
	const navigate = useNavigate();
	const goBack = useGoBack();
	const context = useContext(AlarmsContext);
	const alarms = context.alarms;
	useEffect(() => {
		const updateColumnVisibility = () => {
			setShowStartedAt(window.innerWidth > STARTED_AT_COLUMN_MIN_WIDTH);
		};

		window.addEventListener("resize", updateColumnVisibility);

		return () => {
			window.removeEventListener("resize", updateColumnVisibility);
		};
	}, []);

	const goToDevice = (deviceId: string) => {
		Promise.resolve(
			navigate(`/devices/${encodeURIComponent(deviceId)}`)
		).catch(console.log);
	};

	if (alarms === null) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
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
						<NotificationsIcon />
						<span>{t("alarms.title")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					<div className="grid-item full-width">
						{alarms.length === 0 && (
							<div className="centered">
								{t("alarms.noActive")}
							</div>
						)}
						{alarms.length > 0 && (
							<table>
								<thead>
									<tr className="underline">
										<th>{t("alarms.device")}</th>
										<th>{t("alarms.alarm")}</th>
										{showStartedAt && (
											<th>{t("alarms.started")}</th>
										)}
									</tr>
								</thead>
								<tbody>
									{alarms.map((alarm) => {
										return (
											<tr
												key={`${alarm.deviceId}-${alarm.measurementId}-${alarm.type}-${alarm.name}`}
											>
												<td>
													<span
														className="clickable"
														onClick={() => {
															goToDevice(
																alarm.deviceId
															);
														}}
													>
														{alarm.deviceName}
													</span>
												</td>
												<td>{alarm.name}</td>
												{showStartedAt && (
													<td>
														{timeElapsed(
															alarm.time,
															t
														)}
													</td>
												)}
											</tr>
										);
									})}
								</tbody>
							</table>
						)}
					</div>
				</div>
			</section>
		</section>
	);
}
