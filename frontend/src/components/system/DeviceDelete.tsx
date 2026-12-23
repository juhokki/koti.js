import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import {
	deviceDeleteBlocker,
	type DeviceDraftContext
} from "./DeviceManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";

// Deleting is not available until device management can save. Devices used
// in an asset cannot be deleted.
export default function DeviceDelete() {
	const { draft, path, isNew } = useOutletContext<DeviceDraftContext>();
	const { assets } = useContext(AssetsContext);
	const unavailable = isNew
		? "Laitetta ei löytynyt."
		: deviceDeleteBlocker(draft.id, assets);
	return (
		<DeleteConfirmation
			title="Poista laite"
			backPath={path}
			unavailable={unavailable}
		>
			{!unavailable && (
				<p>Haluatko varmasti poistaa laitteen {draft.name}?</p>
			)}
		</DeleteConfirmation>
	);
}
