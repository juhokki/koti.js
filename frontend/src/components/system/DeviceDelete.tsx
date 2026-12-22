import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import type { DeviceDraftContext } from "./DeviceManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";

// Deleting is not available until device management can save.
export default function DeviceDelete() {
	const { draft, path, isNew } = useOutletContext<DeviceDraftContext>();
	const { assets } = useContext(AssetsContext);
	const usedIn = assets
		.filter((asset) => asset.deviceIds.includes(draft.id))
		.map((asset) => asset.name);
	return (
		<DeleteConfirmation
			title="Poista laite"
			backPath={path}
			unavailable="Laitetta ei löytynyt."
		>
			{!isNew && (
				<>
					<p>Haluatko varmasti poistaa laitteen {draft.name}?</p>
					{usedIn.length > 0 && (
						<p>Laite on käytössä kohteissa: {usedIn.join(", ")}.</p>
					)}
				</>
			)}
		</DeleteConfirmation>
	);
}
