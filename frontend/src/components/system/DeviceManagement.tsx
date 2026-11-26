import {
	useContext,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useParams } from "react-router-dom";
import type { Device } from "../../interface/Asset";
import { AssetsContext } from "../../context/AssetsContext";
import ManagementHeader from "../common/ManagementHeader";
import TreeList, { type TreeNode } from "../common/TreeList";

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
	const device = devices.find((device) => device.id === deviceId);
	if (deviceId && device && !loading) {
		return <DeviceDraft key={device.id} device={device} />;
	}
	const types = [...new Set(devices.map((device) => device.type))].sort();
	const nodes: TreeNode[] = types.map((type) => ({
		id: type,
		label: type.replace(/([a-z])([A-Z])/g, "$1 $2"),
		icon: "extension",
		children: devices
			.filter((device) => device.type === type)
			.sort(
				(first, second) =>
					first.name.localeCompare(second.name, "fi") ||
					first.id.localeCompare(second.id)
			)
			.map((device) => ({
				id: device.id,
				label: device.name,
				icon: device.icon,
				to: `/system/devices/${encodeURIComponent(device.id)}`
			}))
	}));
	return (
		<section>
			<ManagementHeader
				title={deviceId ? (device?.name ?? "Laite") : "Laitteet"}
				backPath={deviceId ? "/system/devices" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader" />
					</div>
				) : deviceId ? (
					<p>Laitetta ei löytynyt.</p>
				) : devices.length ? (
					<TreeList label="Laitteet" nodes={nodes} />
				) : (
					<p>Ei laitteita.</p>
				)}
			</section>
		</section>
	);
}
