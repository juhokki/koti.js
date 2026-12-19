import {
	useContext,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import EditIcon from "@mui/icons-material/Edit";
import ExtensionIcon from "@mui/icons-material/Extension";
import Icon from "@mui/material/Icon";
import type { Device } from "../../interface/Asset";
import { AssetsContext } from "../../context/AssetsContext";
import ManagementHeader from "../common/ManagementHeader";

export interface DeviceDraftContext {
	draft: Device;
	setDraft: Dispatch<SetStateAction<Device>>;
}

function DeviceDraft({ device }: { device: Device }) {
	const [draft, setDraft] = useState(device);
	return (
		<Outlet context={{ draft, setDraft } satisfies DeviceDraftContext} />
	);
}

export default function DeviceManagement() {
	const { devices, loading } = useContext(AssetsContext);
	const { deviceId } = useParams();
	const navigate = useNavigate();
	const device = devices.find((device) => device.id === deviceId);
	if (deviceId && device && !loading) {
		return <DeviceDraft key={device.id} device={device} />;
	}
	const types = [...new Set(devices.map((device) => device.type))].sort();
	return (
		<section>
			<ManagementHeader
				icon="devices"
				title={deviceId ? "Laite" : "Laitteet"}
				backPath={deviceId ? "/system/devices" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : deviceId ? (
					<div className="centered">Laitetta ei löytynyt.</div>
				) : devices.length === 0 ? (
					<div className="centered">Ei laitteita.</div>
				) : (
					<div className="grid">
						{types.map((type) => (
							<div className="grid-item full-width" key={type}>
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
												(device) => device.type === type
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
																{device.icon}
															</Icon>
															<span>
																{device.name}
															</span>
														</div>
													</th>
													<td>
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
															<span>Muokkaa</span>
														</button>
													</td>
												</tr>
											))}
									</tbody>
								</table>
							</div>
						))}
					</div>
				)}
			</section>
		</section>
	);
}
