import type { TFunction } from "i18next";
import {
	useContext,
	useEffect,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DevicesIcon from "@mui/icons-material/Devices";
import Icon from "@mui/material/Icon";
import { DeviceOnlineStatus } from "../../../../shared/constants";
import type { Asset, Device } from "../../../../shared/model";
import type { IntegrationDeviceTypes } from "../../../../shared/api";
import { AssetsContext } from "../../context/AssetsContext";
import SystemApi from "../../api/SystemApi";
import { integrationName } from "./deviceTypes";
import ManagementHeader from "../common/ManagementHeader";

export interface DeviceDraftContext {
	draft: Device;
	setDraft: Dispatch<SetStateAction<Device>>;
	// Version of the assets and devices when the draft was opened.
	version: string | undefined;
	// Path of the draft's edit page.
	path: string;
	isNew: boolean;
	// Device types and their measurements for each integration.
	deviceTypes: IntegrationDeviceTypes[];
}

// A new device of the first device type.
function newDevice(deviceTypes: IntegrationDeviceTypes[]): Device | undefined {
	const first = deviceTypes.find((entry) => entry.deviceTypes.length > 0);
	const type = first?.deviceTypes[0];
	if (!first || !type) {
		return undefined;
	}
	return {
		id: "",
		integration: first.integration,
		type: type.type,
		name: "",
		icon: "",
		measurements: [],
		onlineStatus: DeviceOnlineStatus.UNKNOWN
	};
}

function assetNames(assets: Asset[]) {
	return assets.map((asset) => asset.name).join(", ");
}

// Why the device cannot be deleted, or "" if it can. Devices used in an asset
// cannot be deleted.
export function deviceDeleteBlocker(id: string, assets: Asset[], t: TFunction) {
	const users = assets.filter(
		(asset) =>
			asset.deviceIds.includes(id) ||
			asset.summary?.devices.some((entry) => entry.deviceId === id)
	);
	return users.length > 0
		? t("devices.inUse", { assets: assetNames(users) })
		: "";
}

// Why the measurement cannot be removed from the device, or "" if it can.
// Measurements shown in an asset summary cannot be removed.
export function measurementRemoveBlocker(
	deviceId: string,
	measurementId: string,
	assets: Asset[],
	t: TFunction
) {
	const users = assets.filter((asset) =>
		asset.summary?.devices.some(
			(entry) =>
				entry.deviceId === deviceId &&
				entry.measurementIds.includes(measurementId)
		)
	);
	return users.length > 0
		? t("measurements.inUse", { assets: assetNames(users) })
		: "";
}

function DeviceList({ devices }: { devices: Device[] }) {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<DevicesIcon />
				<span>{t("devices.title")}</span>
			</h3>
			<table className="margin-top">
				<thead>
					<tr className="underline">
						<th>{t("devices.device")}</th>
						<th className="hide-on-small-screen">
							{t("devices.integration")}
						</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{[...devices]
						.sort(
							(first, second) =>
								first.name.localeCompare(
									second.name,
									i18n.language
								) || first.id.localeCompare(second.id)
						)
						.map((device) => (
							<tr key={device.id}>
								<th>
									<div>
										<Icon>{device.icon}</Icon>
										<span>{device.name}</span>
									</div>
								</th>
								<td className="hide-on-small-screen">
									{integrationName(device.integration)}
								</td>
								<td className="narrow-cell">
									<button
										type="button"
										aria-label={t("devices.edit", {
											name: device.name
										})}
										onClick={() => {
											Promise.resolve(
												navigate(
													`/system/devices/${encodeURIComponent(device.id)}`
												)
											).catch(console.log);
										}}
									>
										<EditIcon />
										<span>{t("common.edit")}</span>
									</button>
								</td>
							</tr>
						))}
				</tbody>
			</table>
		</div>
	);
}

function DeviceDraft({
	device,
	isNew,
	deviceTypes
}: {
	device: Device;
	isNew: boolean;
	deviceTypes: IntegrationDeviceTypes[];
}) {
	const [draft, setDraft] = useState(device);
	const [version] = useState(useContext(AssetsContext).version);
	const path = isNew
		? "/system/devices/new"
		: `/system/devices/${encodeURIComponent(device.id)}`;
	return (
		<Outlet
			context={
				{
					draft,
					setDraft,
					version,
					path,
					isNew,
					deviceTypes
				} satisfies DeviceDraftContext
			}
		/>
	);
}

export default function DeviceManagement({
	create = false
}: {
	create?: boolean;
}) {
	const { t } = useTranslation();
	const { devices, loading: devicesLoading } = useContext(AssetsContext);
	const { deviceId } = useParams();
	const navigate = useNavigate();
	const [deviceTypes, setDeviceTypes] = useState<
		IntegrationDeviceTypes[] | null
	>(null);
	const [deviceTypesError, setDeviceTypesError] = useState(false);
	const editing = create || Boolean(deviceId);
	useEffect(() => {
		if (!editing || deviceTypes) {
			return;
		}
		SystemApi.getDeviceTypes()
			.then(setDeviceTypes)
			.catch((error: unknown) => {
				console.log(error);
				setDeviceTypesError(true);
			});
	}, [editing, deviceTypes]);
	const loading =
		(devicesLoading ?? false) ||
		(editing && !deviceTypes && !deviceTypesError);
	const device = devices.find((device) => device.id === deviceId);
	const created = create && deviceTypes ? newDevice(deviceTypes) : undefined;
	if (created && deviceTypes && !loading) {
		return (
			<DeviceDraft
				key="new"
				device={created}
				isNew
				deviceTypes={deviceTypes}
			/>
		);
	}
	if (deviceId && device && deviceTypes && !loading) {
		return (
			<DeviceDraft
				key={device.id}
				device={device}
				isNew={false}
				deviceTypes={deviceTypes}
			/>
		);
	}
	return (
		<section>
			<ManagementHeader
				icon="devices"
				title={
					deviceId || create
						? t("devices.device")
						: t("devices.title")
				}
				backPath={deviceId || create ? "/system/devices" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : deviceTypesError ? (
					<div role="alert" className="message error">
						{t("devices.typesFailed")}
					</div>
				) : editing ? (
					<div className="centered">{t("devices.notFound")}</div>
				) : (
					<>
						{devices.length === 0 && (
							<div className="centered">{t("devices.empty")}</div>
						)}
						<div className="grid">
							{devices.length > 0 && (
								<DeviceList devices={devices} />
							)}
							<div className="buttons">
								<button
									type="button"
									onClick={() => {
										Promise.resolve(
											navigate("/system/devices/new")
										).catch(console.log);
									}}
								>
									<AddIcon />
									<span>{t("devices.new")}</span>
								</button>
							</div>
						</div>
					</>
				)}
			</section>
		</section>
	);
}
