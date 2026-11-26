import { useNavigate, useOutletContext } from "react-router-dom";
import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import IconButton from "@mui/material/IconButton";
import { DeviceType } from "../../interface/Asset";
import type { DeviceDraftContext } from "./DeviceManagement";
import ManagementHeader from "../common/ManagementHeader";

export default function DeviceEdit() {
	const { draft, setDraft } = useOutletContext<DeviceDraftContext>();
	const navigate = useNavigate();
	const devicePath = `/system/devices/${encodeURIComponent(draft.id)}`;
	const open = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	return (
		<section>
			<ManagementHeader title={draft.name} backPath="/system/devices" />
			<section className="content">
				<form
					onSubmit={(event) => {
						event.preventDefault();
					}}
				>
					<div className="grid">
						<section className="grid-item full-width">
							<h3 className="centered underline">Tiedot</h3>
							<div className="form-fields margin-top">
								<label>
									ID
									<input value={draft.id} readOnly />
								</label>
								<label>
									Nimi
									<input
										value={draft.name}
										onChange={(event) => {
											setDraft({
												...draft,
												name: event.target.value
											});
										}}
									/>
								</label>
								<label>
									Kuvake
									<input
										value={draft.icon}
										onChange={(event) => {
											setDraft({
												...draft,
												icon: event.target.value
											});
										}}
									/>
								</label>
								<label>
									<span id="device-type-label">Tyyppi</span>
									<Select
										labelId="device-type-label"
										size="small"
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
								</label>
							</div>
						</section>
						<section className="grid-item full-width">
							<h3 className="centered underline">Mittapisteet</h3>
							<div
								className="table-scroll margin-top"
								role="region"
								aria-label="Mittapisteet"
								tabIndex={0}
							>
								<table>
									<thead>
										<tr>
											<th>ID</th>
											<th>Nimi</th>
											<th>Tyyppi</th>
											<th>Yksikkö</th>
											<th>Toiminnot</th>
										</tr>
									</thead>
									<tbody>
										{draft.measurements.map(
											(measurement) => (
												<tr key={measurement.id}>
													<td>{measurement.id}</td>
													<td>{measurement.name}</td>
													<td>{measurement.type}</td>
													<td>
														{measurement.unit ||
															"-"}
													</td>
													<td className="table-actions">
														<IconButton
															color="primary"
															aria-label={`Muokkaa mittapistettä ${measurement.name}`}
															title="Muokkaa"
															onClick={() => {
																open(
																	`${devicePath}/measurements/${encodeURIComponent(measurement.id)}/edit`
																);
															}}
														>
															<EditIcon />
														</IconButton>
														<IconButton
															color="error"
															aria-label={`Poista mittapiste ${measurement.name}`}
															title="Poista"
															onClick={() => {
																open(
																	`${devicePath}/measurements/${encodeURIComponent(measurement.id)}/delete`
																);
															}}
														>
															<DeleteIcon />
														</IconButton>
													</td>
												</tr>
											)
										)}
									</tbody>
								</table>
							</div>
							{draft.measurements.length === 0 && (
								<p>Ei mittapisteitä.</p>
							)}
							<div className="buttons">
								<button
									type="button"
									onClick={() => {
										open(`${devicePath}/measurements/new`);
									}}
								>
									<AddIcon />
									Uusi mittapiste
								</button>
							</div>
						</section>
					</div>
					<div className="buttons">
						<button type="submit" disabled>
							<SaveIcon />
							Tallenna
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}
