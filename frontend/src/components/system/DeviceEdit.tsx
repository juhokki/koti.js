import { useContext, useId } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SpeedIcon from "@mui/icons-material/Speed";
import Icon from "@mui/material/Icon";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import { DeviceType } from "../../interface/Asset";
import { AssetsContext } from "../../context/AssetsContext";
import { idError, idFromName } from "./ids";
import type { DeviceDraftContext } from "./DeviceManagement";
import FormRow from "../common/FormRow";
import IdField from "../common/IdField";
import ManagementHeader from "../common/ManagementHeader";

export default function DeviceEdit() {
	const {
		draft,
		setDraft,
		path: devicePath,
		isNew
	} = useOutletContext<DeviceDraftContext>();
	const { devices } = useContext(AssetsContext);
	const navigate = useNavigate();
	const id = useId();
	const error = isNew
		? idError(
				draft.id,
				devices.map((device) => device.id)
			)
		: "";
	const open = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	return (
		<section>
			<ManagementHeader
				icon={draft.icon}
				title={isNew ? draft.name || "Uusi laite" : draft.name}
				backPath="/system/devices"
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<Icon>{draft.icon}</Icon>
							<span>Tiedot</span>
						</h3>
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						<table className="margin-top">
							<tbody>
								<IdField id={`${id}-id`} value={draft.id} />
								<FormRow id={`${id}-name`} label="Nimi">
									<input
										id={`${id}-name`}
										type="text"
										value={draft.name}
										onChange={(event) => {
											// New devices get their ID from the name.
											setDraft({
												...draft,
												name: event.target.value,
												...(isNew && {
													id: idFromName(
														event.target.value
													)
												})
											});
										}}
									/>
								</FormRow>
								<FormRow id={`${id}-icon`} label="Kuvake">
									<input
										id={`${id}-icon`}
										type="text"
										value={draft.icon}
										onChange={(event) => {
											setDraft({
												...draft,
												icon: event.target.value
											});
										}}
									/>
								</FormRow>
								<FormRow id={`${id}-type`} label="Tyyppi">
									<Select
										labelId={`${id}-type-label`}
										size="small"
										fullWidth
										value={draft.type}
										onChange={(event) => {
											setDraft({
												...draft,
												type: event.target.value
											});
										}}
									>
										{Object.values(DeviceType).map(
											(type) => (
												<MenuItem
													key={type}
													value={type}
												>
													{type.replace(
														/([a-z])([A-Z])/g,
														"$1 $2"
													)}
												</MenuItem>
											)
										)}
									</Select>
								</FormRow>
							</tbody>
						</table>
					</div>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<SpeedIcon />
							<span>Mittapisteet</span>
						</h3>
						{draft.measurements.length === 0 ? (
							<div className="centered margin-top">
								Ei mittapisteitä.
							</div>
						) : (
							<table className="margin-top">
								<thead>
									<tr className="underline">
										<th>Nimi</th>
										<th className="hide-on-small-screen">
											ID
										</th>
										<th className="hide-on-small-screen">
											Tyyppi
										</th>
										<th className="hide-on-small-screen">
											Yksikkö
										</th>
										<th></th>
									</tr>
								</thead>
								<tbody>
									{draft.measurements.map((measurement) => (
										<tr key={measurement.id}>
											<td>{measurement.name}</td>
											<td className="hide-on-small-screen">
												{measurement.id}
											</td>
											<td className="hide-on-small-screen">
												{measurement.type}
											</td>
											<td className="hide-on-small-screen">
												{measurement.unit || "-"}
											</td>
											<td className="narrow-cell">
												<button
													type="button"
													aria-label={`Muokkaa mittapistettä ${measurement.name}`}
													onClick={() => {
														open(
															`${devicePath}/measurements/${encodeURIComponent(measurement.id)}/edit`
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
						)}
						<div className="buttons">
							<button
								type="button"
								onClick={() => {
									open(`${devicePath}/measurements/new`);
								}}
							>
								<AddIcon />
								<span>Uusi mittapiste</span>
							</button>
						</div>
					</div>
					<div className="buttons">
						{!isNew && (
							<button
								type="button"
								className="danger"
								onClick={() => {
									open(`${devicePath}/delete`);
								}}
							>
								<DeleteIcon />
								<span>Poista</span>
							</button>
						)}
						<button type="submit" disabled>
							<SaveIcon />
							<span>Tallenna</span>
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}
