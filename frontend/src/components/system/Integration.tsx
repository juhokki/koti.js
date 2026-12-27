import { useContext, useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import SettingsIcon from "@mui/icons-material/Settings";
import SystemApi from "../../api/SystemApi";
import { IntegrationInfo } from "../../interface/IntegrationInfo";
import { AppContext } from "../../context/AppContext";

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
	const navigate = useNavigate();
	const { name } = useParams();
	const { failedIntegrations = [] } = useContext(AppContext);
	const failed = name !== undefined && failedIntegrations.includes(name);
	const goBack = () => {
		Promise.resolve(navigate("/system")).catch(console.log);
	};

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [info, setInfo] = useState<IntegrationInfo>();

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
						<IconAction label="Takaisin" onClick={goBack}>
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
					<div className="centered">
						Tietojen hakeminen ei onnistunut.
					</div>
				) : (
					<div className="grid">
						<div className="grid-item">
							<h3 className="centered underline">
								<SettingsIcon />
								<span>Parametrit</span>
							</h3>
							{info.parameters.length === 0 ? (
								<div className="centered margin-top">
									Ei parametreja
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
																	Avaa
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
