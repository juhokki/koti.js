import { useContext } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import Icon from "@mui/material/Icon";
import IconAction from "../common/IconAction";
import useDevice from "../../hooks/useDevice";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset } from "../../../../shared/model";
import { findAssetPath } from "../../util/AssetPathUtil";

/** Assets that show the device, in their devices or in their summary. */
export const getDeviceAssets = (assets: Asset[], deviceId: string) =>
	assets.filter(
		(asset) =>
			asset.deviceIds.includes(deviceId) ||
			!!asset.summary?.devices.some(
				(entry) => entry.deviceId === deviceId
			)
	);

export default function DeviceAssets() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { assets } = useContext(AssetsContext);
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

	const deviceAssets = getDeviceAssets(assets, device.id);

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
							<AccountTreeIcon />
							<span>{t("assets.title")}</span>
						</h3>
						{deviceAssets.length === 0 && (
							<div className="centered margin-top">
								{t("devices.noAssets")}
							</div>
						)}
						{deviceAssets.length > 0 && (
							<table className="margin-top">
								<tbody>
									{deviceAssets.map((asset) => {
										const path = findAssetPath(
											assets,
											asset.id
										);
										return (
											<tr key={asset.id}>
												<th>
													<div>
														<Icon>
															{asset.icon}
														</Icon>
														<span>
															{asset.name}
														</span>
													</div>
												</th>
												<td className="narrow-cell">
													{path && (
														<button
															type="button"
															aria-label={t(
																"assets.open",
																{
																	name: asset.name
																}
															)}
															onClick={() => {
																Promise.resolve(
																	navigate(
																		[
																			"/assets",
																			...path
																		].join(
																			"/"
																		)
																	)
																).catch(
																	console.log
																);
															}}
														>
															{t("common.open")}
														</button>
													)}
												</td>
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
