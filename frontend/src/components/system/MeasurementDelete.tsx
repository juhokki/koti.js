import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import type { DeviceDraftContext } from "./DeviceManagement";
import ManagementHeader from "../common/ManagementHeader";

export default function MeasurementDelete() {
	const { draft, setDraft } = useOutletContext<DeviceDraftContext>();
	const { measurementId } = useParams();
	const navigate = useNavigate();
	const devicePath = `/system/devices/${encodeURIComponent(draft.id)}`;
	const measurement = draft.measurements.find(
		(entry) => entry.id === measurementId
	);
	const goBack = () => {
		Promise.resolve(navigate(devicePath)).catch(console.log);
	};
	const remove = () => {
		if (!measurement) {
			return;
		}
		setDraft((current) => ({
			...current,
			measurements: current.measurements.filter(
				(entry) => entry.id !== measurement.id
			)
		}));
		goBack();
	};
	return (
		<section>
			<ManagementHeader
				icon="delete"
				title="Poista mittapiste"
				backPath={devicePath}
			/>
			<section className="content">
				{measurement ? (
					<>
						<div className="grid">
							<section className="grid-item full-width">
								<h3 className="centered underline">
									Vahvista poisto
								</h3>
								<p>
									Haluatko varmasti poistaa mittapisteen{" "}
									{measurement.name}?
								</p>
							</section>
						</div>
						<div className="buttons">
							<button type="button" onClick={goBack}>
								<CloseIcon />
								<span>Peruuta</span>
							</button>
							<button
								type="button"
								className="danger"
								onClick={remove}
							>
								<DeleteIcon />
								<span>Poista</span>
							</button>
						</div>
					</>
				) : (
					<div className="centered">Mittapistettä ei löytynyt.</div>
				)}
			</section>
		</section>
	);
}
