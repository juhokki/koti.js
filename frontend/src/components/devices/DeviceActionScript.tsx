import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import Icon from "@mui/material/Icon";
import useDevice from "../../hooks/useDevice";
import ActionsApi from "../../api/ActionsApi";

export default function DeviceActionScript() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const { device, devicePath } = useDevice();
	const [running, setRunning] = useState(false);
	const [result, setResult] = useState<{ ok: boolean; error?: string }>();

	const goBack = () => {
		const params = new URLSearchParams(location.search);
		params.delete("action");
		const search = params.size > 0 ? `?${params.toString()}` : "";

		Promise.resolve(navigate(`${devicePath}/actions${search}`)).catch(
			console.log
		);
	};

	if (!device) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	const [measurementId, index] = (searchParams.get("action") ?? "").split(
		":"
	);
	const measurement = device.measurements.find((m) => m.id === measurementId);
	const action = measurement?.actions[Number(index)];

	const run = () => {
		if (!measurement || !action) {
			return;
		}

		setRunning(true);
		setResult(undefined);
		ActionsApi.executeAction(
			device.id,
			measurement.id,
			action.name,
			action.trigger
		)
			.then(setResult)
			.catch((error: unknown) => {
				setResult({
					ok: false,
					error:
						error instanceof Error ? error.message : String(error)
				});
			})
			.finally(() => {
				setRunning(false);
			});
	};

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
							<AutoAwesomeIcon />
							<span>{action?.name ?? t("actions.script")}</span>
						</h3>
						{!action && (
							<div className="centered margin-top">
								{t("actions.noScript")}
							</div>
						)}
						{action && (
							<>
								<div className="margin-top margin-bottom">
									<div className="grid-sub-item">
										{action.script}
									</div>
								</div>
								<div className="buttons">
									<button
										type="button"
										onClick={run}
										disabled={running}
									>
										<PlayArrowIcon />
										<span>{t("actions.run")}</span>
									</button>
								</div>
								{running && (
									<div className="loader-container">
										<div className="loader"></div>
									</div>
								)}
								{result?.ok === true && (
									<div className="centered margin-top">
										OK
									</div>
								)}
								{result?.ok === false && (
									<div className="message error">
										{result.error}
									</div>
								)}
							</>
						)}
					</div>
				</div>
			</section>
		</section>
	);
}
