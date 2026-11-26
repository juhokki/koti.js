import { useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import SaveIcon from "@mui/icons-material/Save";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Checkbox from "@mui/material/Checkbox";
import { MeasurementType, type Measurement } from "../../interface/Asset";
import type { DeviceDraftContext } from "./DeviceManagement";
import ManagementHeader from "../common/ManagementHeader";

function MeasurementForm({ measurement }: { measurement?: Measurement }) {
	const { draft, setDraft } = useOutletContext<DeviceDraftContext>();
	const navigate = useNavigate();
	const devicePath = `/system/devices/${encodeURIComponent(draft.id)}`;
	const [id, setId] = useState(measurement?.id ?? "");
	const [name, setName] = useState(measurement?.name ?? "");
	const [icon, setIcon] = useState(measurement?.icon ?? "");
	const [type, setType] = useState(
		measurement?.type ?? MeasurementType.Number
	);
	const [unit, setUnit] = useState(measurement?.unit ?? "");
	const [controllable, setControllable] = useState(
		measurement?.controllable ?? false
	);
	const [disabled, setDisabled] = useState(measurement?.disabled ?? false);
	const [minimum, setMinimum] = useState(measurement?.min?.toString() ?? "");
	const [maximum, setMaximum] = useState(measurement?.max?.toString() ?? "");
	const [steps, setSteps] = useState(measurement?.steps?.join(", ") ?? "");
	const [error, setError] = useState("");
	const save = () => {
		const measurementId = id.trim();
		if (!measurementId || !name.trim()) {
			setError("ID ja nimi ovat pakollisia.");
			return;
		}
		if (
			draft.measurements.some(
				(entry) =>
					entry.id === measurementId && entry.id !== measurement?.id
			)
		) {
			setError("Mittapisteen ID on jo käytössä.");
			return;
		}
		const min = minimum.trim() === "" ? undefined : Number(minimum);
		const max = maximum.trim() === "" ? undefined : Number(maximum);
		if (
			(min !== undefined && !Number.isFinite(min)) ||
			(max !== undefined && !Number.isFinite(max)) ||
			(min !== undefined && max !== undefined && min > max)
		) {
			setError("Tarkista minimi ja maksimi.");
			return;
		}
		const stepValues =
			steps.trim() === ""
				? undefined
				: steps.split(",").map((value) => Number(value.trim()));
		if (
			stepValues &&
			(steps.split(",").some((value) => value.trim() === "") ||
				stepValues.some((value) => !Number.isFinite(value)))
		) {
			setError("Askelten tulee olla pilkuilla erotettuja numeroita.");
			return;
		}
		const updated: Measurement = {
			deviceId: draft.id,
			id: measurementId,
			name: name.trim(),
			icon,
			type,
			unit,
			controllable,
			disabled,
			min,
			max,
			steps: stepValues,
			actions: measurement?.actions ?? [],
			alarms: measurement?.alarms ?? [],
			schedules: measurement?.schedules ?? []
		};
		setDraft((current) => ({
			...current,
			measurements: measurement
				? current.measurements.map((entry) =>
						entry.id === measurement.id ? updated : entry
					)
				: [...current.measurements, updated]
		}));
		Promise.resolve(navigate(devicePath)).catch(console.log);
	};
	return (
		<section>
			<ManagementHeader
				title={measurement ? measurement.name : "Uusi mittapiste"}
				backPath={devicePath}
			/>
			<section className="content">
				<form
					onSubmit={(event) => {
						event.preventDefault();
						save();
					}}
				>
					<div className="grid">
						<section className="grid-item full-width">
							<h3 className="centered underline">Tiedot</h3>
							<div className="form-fields margin-top">
								<label>
									ID
									<input
										value={id}
										readOnly={!!measurement}
										required
										onChange={(event) => {
											setId(event.target.value);
										}}
									/>
								</label>
								<label>
									Nimi
									<input
										value={name}
										required
										onChange={(event) => {
											setName(event.target.value);
										}}
									/>
								</label>
								<label>
									Kuvake
									<input
										value={icon}
										onChange={(event) => {
											setIcon(event.target.value);
										}}
									/>
								</label>
								<label>
									<span id="measurement-type-label">
										Tyyppi
									</span>
									<Select
										labelId="measurement-type-label"
										size="small"
										value={type}
										onChange={(event) => {
											setType(event.target.value);
										}}
									>
										{Object.values(MeasurementType).map(
											(value) => (
												<MenuItem
													key={value}
													value={value}
												>
													{value}
												</MenuItem>
											)
										)}
									</Select>
								</label>
								<label>
									Yksikkö
									<input
										value={unit}
										onChange={(event) => {
											setUnit(event.target.value);
										}}
									/>
								</label>
								<label>
									Minimi
									<input
										type="number"
										step="any"
										value={minimum}
										onChange={(event) => {
											setMinimum(event.target.value);
										}}
									/>
								</label>
								<label>
									Maksimi
									<input
										type="number"
										step="any"
										value={maximum}
										onChange={(event) => {
											setMaximum(event.target.value);
										}}
									/>
								</label>
								<label>
									Askeleet
									<input
										value={steps}
										onChange={(event) => {
											setSteps(event.target.value);
										}}
									/>
								</label>
								<label className="form-check">
									<Checkbox
										checked={controllable}
										onChange={(event) => {
											setControllable(
												event.target.checked
											);
										}}
									/>
									Ohjattava
								</label>
								<label className="form-check">
									<Checkbox
										checked={disabled}
										onChange={(event) => {
											setDisabled(event.target.checked);
										}}
									/>
									Poistettu käytöstä
								</label>
							</div>
						</section>
					</div>
					{error && (
						<p role="alert" className="danger">
							{error}
						</p>
					)}
					<div className="buttons">
						<button type="submit">
							<SaveIcon />
							Käytä muutokset
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}

export default function MeasurementEdit() {
	const { measurementId } = useParams();
	const { draft } = useOutletContext<DeviceDraftContext>();
	const measurement = draft.measurements.find(
		(entry) => entry.id === measurementId
	);
	if (measurementId && !measurement) {
		return (
			<section>
				<ManagementHeader
					title="Mittapiste"
					backPath={`/system/devices/${encodeURIComponent(draft.id)}`}
				/>
				<section className="content">
					Mittapistettä ei löytynyt.
				</section>
			</section>
		);
	}
	return (
		<MeasurementForm
			key={measurementId ?? "new"}
			measurement={measurement}
		/>
	);
}
