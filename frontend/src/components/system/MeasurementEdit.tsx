import { useId, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import SpeedIcon from "@mui/icons-material/Speed";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Switch from "@mui/material/Switch";
import { MeasurementType, type Measurement } from "../../interface/Asset";
import type { DeviceDraftContext } from "./DeviceManagement";
import FormRow from "../common/FormRow";
import ManagementHeader from "../common/ManagementHeader";

function MeasurementForm({ measurement }: { measurement?: Measurement }) {
	const { draft, setDraft } = useOutletContext<DeviceDraftContext>();
	const navigate = useNavigate();
	const devicePath = `/system/devices/${encodeURIComponent(draft.id)}`;
	const formId = useId();
	const goBack = () => {
		Promise.resolve(navigate(devicePath)).catch(console.log);
	};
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
		goBack();
	};
	const text = (
		label: string,
		value: string,
		setValue: (value: string) => void,
		props: { type?: string; step?: string; readOnly?: boolean } = {}
	) => (
		<FormRow id={`${formId}-${label}`} label={label}>
			<input
				id={`${formId}-${label}`}
				type="text"
				value={value}
				onChange={(event) => {
					setValue(event.target.value);
				}}
				{...props}
			/>
		</FormRow>
	);
	const toggle = (
		label: string,
		checked: boolean,
		setChecked: (checked: boolean) => void
	) => (
		<FormRow id={`${formId}-${label}`} label={label}>
			<Switch
				id={`${formId}-${label}`}
				checked={checked}
				onChange={(event) => {
					setChecked(event.target.checked);
				}}
			/>
		</FormRow>
	);
	return (
		<section>
			<ManagementHeader
				icon={measurement?.icon}
				title={measurement ? measurement.name : "Uusi mittapiste"}
				backPath={devicePath}
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						save();
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<SpeedIcon />
							<span>Tiedot</span>
						</h3>
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						<table className="margin-top">
							<tbody>
								{text("ID", id, setId, {
									readOnly: !!measurement
								})}
								{text("Nimi", name, setName)}
								{text("Kuvake", icon, setIcon)}
								<FormRow id={`${formId}-type`} label="Tyyppi">
									<Select
										labelId={`${formId}-type-label`}
										size="small"
										fullWidth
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
								</FormRow>
								{text("Yksikkö", unit, setUnit)}
								{text("Minimi", minimum, setMinimum, {
									type: "number",
									step: "any"
								})}
								{text("Maksimi", maximum, setMaximum, {
									type: "number",
									step: "any"
								})}
								{text("Askeleet", steps, setSteps)}
								{toggle(
									"Ohjattava",
									controllable,
									setControllable
								)}
								{toggle(
									"Poistettu käytöstä",
									disabled,
									setDisabled
								)}
							</tbody>
						</table>
					</div>
					<div className="buttons">
						{measurement && (
							<button
								type="button"
								className="danger"
								onClick={() => {
									Promise.resolve(
										navigate(
											`${devicePath}/measurements/${encodeURIComponent(measurement.id)}/delete`
										)
									).catch(console.log);
								}}
							>
								<DeleteIcon />
								<span>Poista</span>
							</button>
						)}
						<button type="button" onClick={goBack}>
							<CloseIcon />
							<span>Peruuta</span>
						</button>
						<button type="submit">
							<CheckIcon />
							<span>Käytä muutokset</span>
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
					<div className="centered">Mittapistettä ei löytynyt.</div>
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
