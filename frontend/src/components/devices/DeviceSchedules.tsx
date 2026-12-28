import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import ScheduleIcon from "@mui/icons-material/Schedule";
import Icon from "@mui/material/Icon";
import useDevice from "../../hooks/useDevice";
import type {
	CronScheduleOptions,
	ScheduleConfig,
	SuncalcScheduleOptions
} from "../../../../shared/config";
import { ScheduleType } from "../../../../shared/constants";

export const getScheduleTime = (schedule: ScheduleConfig) =>
	schedule.type === ScheduleType.Cron
		? (schedule.options as CronScheduleOptions).expression
		: (schedule.options as SuncalcScheduleOptions).property;

export default function DeviceSchedules() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { device, devicePath, returnPath } = useDevice();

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
		(measurement) => measurement.schedules.length > 0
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
							<ScheduleIcon />
							<span>{t("schedules.title")}</span>
						</h3>
						{measurements.length === 0 && (
							<div className="centered margin-top">
								{t("schedules.empty")}
							</div>
						)}
						{measurements.length > 0 && (
							<table className="margin-top">
								<thead>
									<tr className="underline">
										<th>{t("schedules.schedule")}</th>
										<th className="hide-on-small-screen">
											{t("measurements.measurement")}
										</th>
										<th>{t("schedules.time")}</th>
										<th className="hide-on-small-screen">
											{t("common.value")}
										</th>
									</tr>
								</thead>
								<tbody>
									{measurements.flatMap((measurement) =>
										measurement.schedules.map(
											(schedule) => (
												<tr
													key={`${measurement.id}-${schedule.name}-${getScheduleTime(schedule)}`}
												>
													<td>{schedule.name}</td>
													<td className="hide-on-small-screen">
														{measurement.name}
													</td>
													<td>
														{getScheduleTime(
															schedule
														)}
													</td>
													<td className="hide-on-small-screen">
														{String(schedule.value)}
													</td>
												</tr>
											)
										)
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
