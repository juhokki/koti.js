import {
	useId,
	useState,
	type Dispatch,
	type ReactNode,
	type SetStateAction
} from "react";
import {
	Outlet,
	useNavigate,
	useOutletContext,
	useParams
} from "react-router-dom";
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import InfoIcon from "@mui/icons-material/Info";
import NotificationsIcon from "@mui/icons-material/Notifications";
import ScheduleIcon from "@mui/icons-material/Schedule";
import Switch from "@mui/material/Switch";
import type { Measurement } from "../../../../shared/model";
import type { DeviceDraftContext } from "./DeviceManagement";
import { findDeviceType } from "./deviceTypes";
import { alarmTypeLabels } from "./MeasurementItemEdit";
import { triggerLabels } from "../devices/DeviceActions";
import { getScheduleTime } from "../devices/DeviceSchedules";
import FormRow from "../common/FormRow";
import IdField from "../common/IdField";
import ManagementHeader from "../common/ManagementHeader";

export interface MeasurementDraftContext {
	measurement: Measurement;
	setMeasurement: Dispatch<SetStateAction<Measurement>>;
	// Path of the measurement. Its edit page is `${path}/edit`.
	path: string;
	// Path of the device draft's edit page.
	devicePath: string;
	setDevice: DeviceDraftContext["setDraft"];
	// Whether the device type allows controlling the measurement.
	canControl: boolean;
}

function measurementPath(devicePath: string, measurementId: string) {
	return `${devicePath}/measurements/${encodeURIComponent(measurementId)}`;
}

function MeasurementDraftState({
	measurement: initial,
	devicePath,
	setDevice,
	canControl
}: {
	measurement: Measurement;
	devicePath: string;
	setDevice: DeviceDraftContext["setDraft"];
	canControl: boolean;
}) {
	const [measurement, setMeasurement] = useState(initial);
	return (
		<Outlet
			context={
				{
					measurement,
					setMeasurement,
					path: measurementPath(devicePath, initial.id),
					devicePath,
					setDevice,
					canControl
				} satisfies MeasurementDraftContext
			}
		/>
	);
}

// Keeps a draft of the measurement while it and its alarms, actions and
// schedules are edited. The draft is applied to the device draft on accept.
export function MeasurementDraft() {
	const { measurementId } = useParams();
	const { draft, setDraft, path, deviceTypes } =
		useOutletContext<DeviceDraftContext>();
	const measurement = draft.measurements.find(
		(entry) => entry.id === measurementId
	);
	if (!measurement) {
		return (
			<section>
				<ManagementHeader title="Mittapiste" backPath={path} />
				<section className="content">
					<div className="centered">Mittapistettä ei löytynyt.</div>
				</section>
			</section>
		);
	}
	const definition = findDeviceType(
		deviceTypes,
		draft.integration,
		draft.type
	)?.measurements.find((entry) => entry.id === measurement.id);
	return (
		<MeasurementDraftState
			key={measurement.id}
			measurement={measurement}
			devicePath={path}
			setDevice={setDraft}
			canControl={definition?.controllable ?? false}
		/>
	);
}

// A card listing the alarms, actions or schedules of the measurement.
function ItemCard({
	icon,
	title,
	columns,
	rows,
	empty,
	editLabel,
	onEdit,
	onAdd
}: {
	icon: ReactNode;
	title: string;
	columns: string[];
	// Cells of each row. The first cell is the name of the item.
	rows: string[][];
	empty: string;
	// Accessible label of the edit button, followed by the item name.
	editLabel: string;
	onEdit: (index: number) => void;
	onAdd: () => void;
}) {
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				{icon}
				<span>{title}</span>
			</h3>
			{rows.length === 0 ? (
				<div className="centered margin-top">{empty}</div>
			) : (
				<table className="margin-top">
					<thead>
						<tr className="underline">
							{columns.map((column, index) => (
								<th
									key={column}
									className={
										index > 0
											? "hide-on-small-screen"
											: undefined
									}
								>
									{column}
								</th>
							))}
							<th></th>
						</tr>
					</thead>
					<tbody>
						{rows.map((cells, index) => (
							<tr key={index}>
								{cells.map((cell, cellIndex) => (
									<td
										key={cellIndex}
										className={
											cellIndex > 0
												? "hide-on-small-screen"
												: undefined
										}
									>
										{cell}
									</td>
								))}
								<td className="narrow-cell">
									<button
										type="button"
										aria-label={`${editLabel} ${cells[0] ?? ""}`}
										onClick={() => {
											onEdit(index);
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
			)}
			<div className="buttons">
				<button
					type="button"
					aria-label={`Lisää ${title.toLowerCase()}`}
					onClick={onAdd}
				>
					<AddIcon />
					<span>Lisää</span>
				</button>
			</div>
		</div>
	);
}

export default function MeasurementEdit() {
	const {
		measurement,
		setMeasurement,
		path,
		devicePath,
		setDevice,
		canControl
	} = useOutletContext<MeasurementDraftContext>();
	const navigate = useNavigate();
	const formId = useId();
	const [error, setError] = useState("");
	const open = (to: string) => {
		Promise.resolve(navigate(to)).catch(console.log);
	};
	const save = () => {
		const name = measurement.name.trim();
		if (!name) {
			setError("Nimi on pakollinen.");
			return;
		}
		setDevice((current) => ({
			...current,
			measurements: current.measurements.map((entry) =>
				entry.id === measurement.id
					? {
							...measurement,
							name,
							controllable: canControl && measurement.controllable
						}
					: entry
			)
		}));
		open(devicePath);
	};
	return (
		<section>
			<ManagementHeader
				icon={measurement.icon}
				title={measurement.name}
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
							<InfoIcon />
							<span>Tiedot</span>
						</h3>
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						<table className="margin-top">
							<tbody>
								<IdField
									id={`${formId}-id`}
									value={measurement.id}
								/>
								<FormRow id={`${formId}-name`} label="Nimi">
									<input
										id={`${formId}-name`}
										type="text"
										value={measurement.name}
										onChange={(event) => {
											setMeasurement({
												...measurement,
												name: event.target.value
											});
										}}
									/>
								</FormRow>
								{canControl && (
									<FormRow
										id={`${formId}-controllable`}
										label="Ohjattava"
									>
										<Switch
											id={`${formId}-controllable`}
											checked={measurement.controllable}
											onChange={(event) => {
												setMeasurement({
													...measurement,
													controllable:
														event.target.checked
												});
											}}
										/>
									</FormRow>
								)}
								<Property
									id={`${formId}-icon`}
									label="Kuvake"
									value={measurement.icon}
								/>
								<Property
									id={`${formId}-type`}
									label="Tyyppi"
									value={measurement.type}
								/>
								<Property
									id={`${formId}-unit`}
									label="Yksikkö"
									value={measurement.unit}
								/>
								<Property
									id={`${formId}-min`}
									label="Minimi"
									value={measurement.min?.toString() ?? ""}
								/>
								<Property
									id={`${formId}-max`}
									label="Maksimi"
									value={measurement.max?.toString() ?? ""}
								/>
								<Property
									id={`${formId}-steps`}
									label="Askeleet"
									value={measurement.steps?.join(", ") ?? ""}
								/>
							</tbody>
						</table>
					</div>
					<ItemCard
						icon={<NotificationsIcon />}
						title="Hälytykset"
						columns={["Nimi", "Tyyppi", "Raja-arvo"]}
						rows={measurement.alarms.map((alarm) => [
							alarm.name,
							alarmTypeLabels[alarm.type],
							String(alarm.limit)
						])}
						empty="Ei hälytyksiä."
						editLabel="Muokkaa hälytystä"
						onEdit={(index) => {
							open(`${path}/alarms/${String(index)}`);
						}}
						onAdd={() => {
							open(`${path}/alarms/new`);
						}}
					/>
					<ItemCard
						icon={<AutoAwesomeIcon />}
						title="Toiminnot"
						columns={["Nimi", "Laukaisin"]}
						rows={measurement.actions.map((action) => [
							action.name,
							triggerLabels[action.trigger]
						])}
						empty="Ei toimintoja."
						editLabel="Muokkaa toimintoa"
						onEdit={(index) => {
							open(`${path}/actions/${String(index)}`);
						}}
						onAdd={() => {
							open(`${path}/actions/new`);
						}}
					/>
					<ItemCard
						icon={<ScheduleIcon />}
						title="Ajastukset"
						columns={["Nimi", "Ajankohta", "Arvo"]}
						rows={measurement.schedules.map((schedule) => [
							schedule.name,
							getScheduleTime(schedule),
							String(schedule.value)
						])}
						empty="Ei ajastuksia."
						editLabel="Muokkaa ajastusta"
						onEdit={(index) => {
							open(`${path}/schedules/${String(index)}`);
						}}
						onAdd={() => {
							open(`${path}/schedules/new`);
						}}
					/>
					<div className="buttons">
						<button type="submit">
							<CheckIcon />
							<span>Hyväksy</span>
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}

// A read-only property of the measurement, fixed by its device type.
function Property({
	id,
	label,
	value
}: {
	id: string;
	label: string;
	value: string;
}) {
	return (
		<FormRow id={id} label={label}>
			<span id={id} aria-labelledby={`${id}-label`}>
				{value || "-"}
			</span>
		</FormRow>
	);
}
