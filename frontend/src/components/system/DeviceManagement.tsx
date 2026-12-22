import {
	useContext,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import ExtensionIcon from "@mui/icons-material/Extension";
import Icon from "@mui/material/Icon";
import {
	DeviceOnlineStatus,
	DeviceType,
	type Device
} from "../../interface/Asset";
import { AssetsContext } from "../../context/AssetsContext";
import ManagementHeader from "../common/ManagementHeader";

export interface DeviceDraftContext {
	draft: Device;
	setDraft: Dispatch<SetStateAction<Device>>;
	// Path of the draft's edit page.
	path: string;
	isNew: boolean;
}

const newDevice: Device = {
	id: "",
	type: DeviceType.RestApiIntegration,
	name: "",
	icon: "",
	measurements: [],
	onlineStatus: DeviceOnlineStatus.UNKNOWN
};

function DeviceDraft({ device, isNew }: { device: Device; isNew: boolean }) {
	const [draft, setDraft] = useState(device);
	const path = isNew
		? "/system/devices/new"
		: `/system/devices/${encodeURIComponent(device.id)}`;
	return (
		<Outlet
			context={
				{ draft, setDraft, path, isNew } satisfies DeviceDraftContext
			}
		/>
	);
}

export default function DeviceManagement({
	create = false
}: {
	create?: boolean;
}) {
	const { devices, loading } = useContext(AssetsContext);
	const { deviceId } = useParams();
	const navigate = useNavigate();
	const device = devices.find((device) => device.id === deviceId);
	if (create && !loading) {
		return <DeviceDraft key="new" device={newDevice} isNew />;
	}
	if (deviceId && device && !loading) {
		return <DeviceDraft key={device.id} device={device} isNew={false} />;
	}
	const types = [...new Set(devices.map((device) => device.type))].sort();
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
				) : deviceId ? (
					<div className="centered">Laitetta ei löytynyt.</div>
				) : (
					<>
						{devices.length === 0 && (
							<div className="centered">Ei laitteita.</div>
						)}
						<div className="grid">
							{types.map((type) => (
								<div
									className="grid-item full-width"
									key={type}
								>
									<h3 className="centered underline">
										<ExtensionIcon />
										<span>
											{type.replace(
												/([a-z])([A-Z])/g,
												"$1 $2"
											)}
										</span>
									</h3>
									<table className="margin-top">
										<tbody>
											{devices
												.filter(
													(device) =>
														device.type === type
												)
												.sort(
													(first, second) =>
														first.name.localeCompare(
															second.name,
															"fi"
														) ||
														first.id.localeCompare(
															second.id
														)
												)
												.map((device) => (
													<tr key={device.id}>
														<th>
															<div>
																<Icon>
																	{
																		device.icon
																	}
																</Icon>
																<span>
																	{
																		device.name
																	}
																</span>
															</div>
														</th>
														<td className="narrow-cell">
															<button
																type="button"
																aria-label={`Muokkaa laitetta ${device.name}`}
																onClick={() => {
																	Promise.resolve(
																		navigate(
																			`/system/devices/${encodeURIComponent(device.id)}`
																		)
																	).catch(
																		console.log
																	);
																}}
															>
																<EditIcon />
																<span>
																	Muokkaa
																</span>
															</button>
														</td>
													</tr>
												))}
										</tbody>
									</table>
								</div>
							))}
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
