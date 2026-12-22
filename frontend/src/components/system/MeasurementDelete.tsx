import { useOutletContext, useParams } from "react-router-dom";
import type { DeviceDraftContext } from "./DeviceManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";

export default function MeasurementDelete() {
	const { draft, setDraft, path } = useOutletContext<DeviceDraftContext>();
	const { measurementId } = useParams();
	const measurement = draft.measurements.find(
		(entry) => entry.id === measurementId
	);
	return (
		<DeleteConfirmation
			title="Poista mittapiste"
			backPath={path}
			unavailable="Mittapistettä ei löytynyt."
			onDelete={() => {
				setDraft((current) => ({
					...current,
					measurements: current.measurements.filter(
						(entry) => entry.id !== measurementId
					)
				}));
			}}
		>
			{measurement && (
				<p>
					Haluatko varmasti poistaa mittapisteen {measurement.name}?
				</p>
			)}
		</DeleteConfirmation>
	);
}
