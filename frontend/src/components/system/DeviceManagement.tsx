import {
	useContext,
	useEffect,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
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
export function deviceDeleteBlocker(id: string, assets: Asset[]) {
	const users = assets.filter(
		(asset) =>
			asset.deviceIds.includes(id) ||
			asset.summary?.devices.some((entry) => entry.deviceId === id)
	);
	return users.length > 0
		? `Laitetta ei voi poistaa, koska se on käytössä kohteissa: ${assetNames(users)}.`
		: "";
}

// Why the measurement cannot be removed from the device, or "" if it can.
// Measurements shown in an asset summary cannot be removed.
export function measurementRemoveBlocker(
	deviceId: string,
	measurementId: string,
	assets: Asset[]
) {
	const users = assets.filter((asset) =>
		asset.summary?.devices.some(
			(entry) =>
				entry.deviceId === deviceId &&
				entry.measurementIds.includes(measurementId)
		)
	);
	return users.length > 0
		? `Mittapiste on käytössä kohteiden yhteenvedossa: ${assetNames(users)}.`
		: "";
}

function DeviceList({ devices }: { devices: Device[] }) {
	const navigate = useNavigate();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<DevicesIcon />
				<span>Laitteet</span>
			</h3>
			<table className="margin-top">
				<thead>
					<tr className="underline">
						<th>Laite</th>
						<th className="hide-on-small-screen">Integraatio</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{[...devices]
						.sort(
							(first, second) =>
								first.name.localeCompare(second.name, "fi") ||
								first.id.localeCompare(second.id)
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
										aria-label={`Muokkaa laitetta ${device.name}`}
										onClick={() => {
											Promise.resolve(
												navigate(
													`/system/devices/${encodeURIComponent(device.id)}`
												)
											).catch(console.log);
										}}
									>
										<EditIcon />
										<span>Muokkaa</span>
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
				title={deviceId || create ? "Laite" : "Laitteet"}
				backPath={deviceId || create ? "/system/devices" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : deviceTypesError ? (
					<div role="alert" className="message error">
						Laitetyyppien lataaminen epäonnistui.
					</div>
				) : editing ? (
					<div className="centered">Laitetta ei löytynyt.</div>
				) : (
					<>
						{devices.length === 0 && (
							<div className="centered">Ei laitteita.</div>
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
									<span>Uusi laite</span>
								</button>
							</div>
						</div>
					</>
				)}
			</section>
		</section>
	);
}
