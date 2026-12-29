import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import Icon from "@mui/material/Icon";
import { AssetsContext } from "../../context/AssetsContext";
import DeviceCard from "../devices/DeviceCard";
import useAssetPath from "../../hooks/useAssetPath";
import SummaryView from "./SummaryView";
import useGoBack from "../../hooks/useGoBack";
import ManagementHeader from "../common/ManagementHeader";

export default function AssetView() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const { assets, devices: allDevices, loading } = useContext(AssetsContext);
	const { asset, assetPath, parentPath } = useAssetPath();
	const openLink = (linkedAssetId: string) => {
		Promise.resolve(navigate(`${assetPath}/${linkedAssetId}`)).catch(
			console.log
		);
	};

	if (loading) {
		return (
			<div className="loader-container">
				<div className="loader" />
			</div>
		);
	}
	if (!asset) {
		return (
			<section>
				<ManagementHeader
					title={t("assets.asset")}
					backPath={parentPath}
				/>
				<section className="content centered">
					{t("assets.notFound")}
				</section>
			</section>
		);
	}

	const links = asset.links
		.map((linkedAssetId) => assets.find((a) => a.id === linkedAssetId))
		.filter((linkedAsset) => linkedAsset !== undefined);

	const devices = asset.deviceIds
		.map((id) => allDevices.find((device) => device.id === id))
		.filter((device) => device !== undefined)
		.map((device) => ({
			device,
			displayName: device.name,
			measurements: device.measurements
		}))
		.filter((item) => item.measurements.length > 0);
	const summaryDevices = (asset.summary?.devices ?? []).flatMap((entry) => {
		const device = allDevices.find(
			(device) => device.id === entry.deviceId
		);
		return device
			? [
					{
						device,
						displayName: entry.displayName,
						measurements: entry.measurementIds.flatMap((id) =>
							device.measurements.filter(
								(measurement) => measurement.id === id
							)
						)
					}
				]
			: [];
	});

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack(parentPath);
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<Icon>{asset.icon}</Icon>
						<span>{asset.name}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					{links.map((linkedAsset) => (
						<div className="grid-item" key={linkedAsset.id}>
							<h3
								onClick={() => {
									openLink(linkedAsset.id);
								}}
								className="centered clickable"
							>
								<Icon>{linkedAsset.icon}</Icon>
								<span>{linkedAsset.name}</span>
							</h3>
						</div>
					))}
					{summaryDevices.length > 0 && (
						<SummaryView devices={summaryDevices} />
					)}
					{devices.map(({ device, displayName, measurements }) => (
						<DeviceCard
							device={device}
							displayName={displayName}
							measurements={measurements}
							key={device.id}
						/>
					))}
				</div>
			</section>
		</section>
	);
}
