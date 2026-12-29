import { useContext, useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import SettingsIcon from "@mui/icons-material/Settings";
import SystemApi from "../../api/SystemApi";
import { ParametersInfo } from "../../../../shared/api";
import { AppContext } from "../../context/AppContext";
import useGoBack from "../../hooks/useGoBack";

const getParameterUrl = (value: string | number) => {
	if (typeof value !== "string") {
		return undefined;
	}

	try {
		const url = new URL(value);
		return ["http:", "https:", "ws:", "wss:"].includes(url.protocol)
			? value
			: undefined;
	} catch {
		return undefined;
	}
};

export default function Integration() {
	const { t } = useTranslation();
	const goBack = useGoBack();
	const { name } = useParams();
	const { failedIntegrations = [] } = useContext(AppContext);
	const failed = name !== undefined && failedIntegrations.includes(name);

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [info, setInfo] = useState<ParametersInfo>();

	useEffect(() => {
		if (!name) {
			setLoading(false);
			setError(true);
			return;
		}

		SystemApi.getIntegration(name)
			.then((info) => {
				setLoading(false);
				setInfo(info);
			})
			.catch((e: unknown) => {
				setLoading(false);
				setError(true);
				console.log(e);
			});
	}, [name]);

	if (loading) {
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
								goBack("/system");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<span>{name?.replace(/([a-z])([A-Z])/g, "$1 $2")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				{error || !info ? (
					<div className="centered">{t("common.fetchFailed")}</div>
				) : (
					<div className="grid">
						<div className="grid-item">
							<h3 className="centered underline">
								<SettingsIcon />
								<span>{t("system.parameters")}</span>
							</h3>
							{info.parameters.length === 0 ? (
								<div className="centered margin-top">
									{t("system.noParameters")}
								</div>
							) : (
								<table className="margin-top">
									<tbody>
										{info.parameters.map((parameter) => {
											const url = getParameterUrl(
												parameter.value
											);
											return (
												<tr key={parameter.name}>
													<th className="centered">
														<span>
															{parameter.name}
														</span>
													</th>
													<td
														className={
															failed &&
															parameter.name ===
																"Status"
																? "centered danger-text"
																: "centered"
														}
													>
														<span>
															{url ? (
																<button
																	type="button"
																	onClick={() =>
																		window.open(
																			url,
																			"_blank",
																			"noopener,noreferrer"
																		)
																	}
																>
																	{t(
																		"common.open"
																	)}
																</button>
															) : (
																String(
																	parameter.value
																)
															)}
														</span>
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							)}
						</div>
					</div>
				)}
			</section>
		</section>
	);
}
