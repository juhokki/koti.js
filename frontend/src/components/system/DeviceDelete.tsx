import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import {
	deviceDeleteBlocker,
	type DeviceDraftContext
} from "./DeviceManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";
import { useRestartingSave, withoutItem } from "./assetsConfig";

// Devices used in an asset cannot be deleted.
export default function DeviceDelete() {
	const { draft, version, path, isNew } =
		useOutletContext<DeviceDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const save = useRestartingSave(version);
	const unavailable = isNew
		? "Laitetta ei löytynyt."
		: deviceDeleteBlocker(draft.id, assets);
	return (
		<DeleteConfirmation
			title="Poista laite"
			backPath={path}
			donePath="/system/devices"
			unavailable={unavailable}
			onDelete={() => save(withoutItem(devices, draft.id), assets)}
		>
			{!unavailable && (
				<p>Haluatko varmasti poistaa laitteen {draft.name}?</p>
			)}
		</DeleteConfirmation>
	);
}
