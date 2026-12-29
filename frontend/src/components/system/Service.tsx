import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import SettingsIcon from "@mui/icons-material/Settings";
import SystemApi from "../../api/SystemApi";
import { ParametersInfo } from "../../../../shared/api";
import useGoBack from "../../hooks/useGoBack";

export default function Service() {
	const { t } = useTranslation();
	const goBack = useGoBack();
	const { name } = useParams();

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [info, setInfo] = useState<ParametersInfo>();

	useEffect(() => {
		if (!name) {
			setLoading(false);
			setError(true);
			return;
		}

		SystemApi.getService(name)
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
										{info.parameters.map((parameter) => (
											<tr key={parameter.name}>
												<th className="centered">
													<span>
														{parameter.name}
													</span>
												</th>
												<td className="centered">
													<span>
														{String(
															parameter.value
														)}
													</span>
												</td>
											</tr>
										))}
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
