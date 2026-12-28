import { useContext } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import NotificationsIcon from "@mui/icons-material/Notifications";
import Icon from "@mui/material/Icon";
import useDevice from "../../hooks/useDevice";
import { AlarmsContext } from "../../context/AlarmsContext";
import { timeElapsed } from "../../util/TimeUtil";
import { alarmTypeLabels } from "../system/MeasurementItemEdit";

export default function DeviceAlarms() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { device, devicePath, returnPath } = useDevice();
	const activeAlarms = useContext(AlarmsContext).alarms ?? [];

	const goBack = () => {
		Promise.resolve(
			navigate(returnPath ?? `${devicePath}${location.search}`)
		).catch(console.log);
	};

	if (!device) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	const measurements = device.measurements.filter(
		(measurement) => measurement.alarms.length > 0
	);

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction label={t("common.back")} onClick={goBack}>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<Icon>{device.icon}</Icon>
						<span>{device.name}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<NotificationsIcon />
							<span>{t("alarms.title")}</span>
						</h3>
						{measurements.length === 0 && (
							<div className="centered margin-top">
								{t("alarms.empty")}
							</div>
						)}
						{measurements.length > 0 && (
							<table className="margin-top">
								<thead>
									<tr className="underline">
										<th>{t("alarms.alarm")}</th>
										<th className="hide-on-small-screen">
											{t("measurements.measurement")}
										</th>
										<th className="hide-on-small-screen">
											{t("common.type")}
										</th>
										<th className="hide-on-small-screen">
											{t("alarms.limit")}
										</th>
										<th>{t("alarms.state")}</th>
									</tr>
								</thead>
								<tbody>
									{measurements.flatMap((measurement) =>
										measurement.alarms.map((alarm) => {
											const active = activeAlarms.find(
												(a) =>
													a.deviceId === device.id &&
													a.measurementId ===
														measurement.id &&
													a.type === alarm.type &&
													a.name === alarm.name
											);

											return (
												<tr
													key={`${measurement.id}-${alarm.type}-${alarm.name}`}
												>
													<td>{alarm.name}</td>
													<td className="hide-on-small-screen">
														{measurement.name}
													</td>
													<td className="hide-on-small-screen">
														{t(
															alarmTypeLabels[
																alarm.type
															]
														)}
													</td>
													<td className="hide-on-small-screen">
														{alarm.limit}
													</td>
													<td>
														{active
															? t(
																	"alarms.startedAgo",
																	{
																		time: timeElapsed(
																			active.time,
																			t
																		)
																	}
																)
															: t("alarms.ok")}
													</td>
												</tr>
											);
										})
									)}
								</tbody>
							</table>
						)}
					</div>
				</div>
			</section>
		</section>
	);
}
