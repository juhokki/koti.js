import { Fragment, useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import type { AnalyticsState } from "../../../../shared/api";
import {
	FindingSeverity,
	isLocale,
	Locale,
	UserRole
} from "../../../../shared/constants";
import { AssetsContext } from "../../context/AssetsContext";
import { UserContext } from "../../context/UserContext";
import { timeElapsed } from "../../util/TimeUtil";

interface FindingsProps {
	state: AnalyticsState;
	// A check could not be started.
	error: boolean;
	onCheck: () => void;
}

export default function Findings({
	state: { checking, lastCheck, findings },
	error,
	onCheck
}: FindingsProps) {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const { user } = useContext(UserContext);
	const { devices } = useContext(AssetsContext);
	const [openId, setOpenId] = useState<string | null>(null);
	const locale = isLocale(i18n.language) ? i18n.language : Locale.English;

	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<TravelExploreIcon />
				<span>{t("analytics.findings")}</span>
			</h3>
			<div className="centered margin-top" role="status">
				{checking
					? t("analytics.checking")
					: lastCheck
						? t("analytics.lastCheck", {
								time: timeElapsed(lastCheck.time, t)
							})
						: t("analytics.notChecked")}
			</div>
			{user?.role === UserRole.Admin && (
				<div className="centered">
					<button onClick={onCheck} disabled={checking}>
						{t("analytics.checkNow")}
					</button>
				</div>
			)}
			{(error || (lastCheck?.failed === true && !checking)) && (
				<div role="alert" className="message error">
					{t("analytics.checkFailed")}
				</div>
			)}
			{findings.length === 0 ? (
				<div className="centered margin-top">
					{t("analytics.noFindings")}
				</div>
			) : (
				<table>
					<thead>
						<tr className="underline">
							<th>{t("analytics.finding")}</th>
							<th>{t("alarms.device")}</th>
							<th className="hide-on-small-screen">
								{t("analytics.found")}
							</th>
						</tr>
					</thead>
					<tbody>
						{findings.map((finding) => {
							const { id, deviceId, severity } = finding;
							const device = devices.find(
								(device) => device.id === deviceId
							);
							const open = openId === id;
							const warning =
								severity === FindingSeverity.Warning;
							const SeverityIcon = warning
								? WarningAmberIcon
								: InfoOutlinedIcon;
							const time = timeElapsed(finding.time, t);

							return (
								<Fragment key={id}>
									<tr>
										<td>
											<button
												className="icon-action finding-title"
												aria-expanded={open}
												onClick={() => {
													setOpenId(open ? null : id);
												}}
											>
												<SeverityIcon
													className={
														warning
															? "finding-warning"
															: undefined
													}
													titleAccess={t(
														`analytics.severities.${severity}`
													)}
												/>
												<span>
													{finding.title[locale]}
												</span>
											</button>
										</td>
										<td className="finding-device">
											{device && (
												<span
													className="clickable"
													onClick={() => {
														Promise.resolve(
															navigate(
																`/devices/${encodeURIComponent(device.id)}`
															)
														).catch(console.log);
													}}
												>
													{device.name}
												</span>
											)}
										</td>
										<td className="hide-on-small-screen">
											{time}
										</td>
									</tr>
									{open && (
										<tr>
											<td colSpan={3}>
												<div className="grid-sub-item finding-description">
													<div>
														{
															finding.description[
																locale
															]
														}
													</div>
													<div className="hint">
														{time}
													</div>
												</div>
											</td>
										</tr>
									)}
								</Fragment>
							);
						})}
					</tbody>
				</table>
			)}
		</div>
	);
}
