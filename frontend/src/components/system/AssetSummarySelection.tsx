import { useContext, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AddIcon from "@mui/icons-material/Add";
import CheckIcon from "@mui/icons-material/Check";
import DeleteIcon from "@mui/icons-material/Delete";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset } from "../../../../shared/model";
import type { AssetDraftContext } from "./AssetManagement";
import ManagementHeader from "../common/ManagementHeader";

type Summary = NonNullable<Asset["summary"]>;

interface Row {
	name: string;
	deviceId: string;
	measurementId: string;
}

function rowsFrom(summary: Asset["summary"]): Row[] {
	return (summary?.devices ?? []).flatMap((entry) =>
		entry.measurementIds.map((measurementId) => ({
			name: entry.displayName,
			deviceId: entry.deviceId,
			measurementId
		}))
	);
}

// Joins consecutive rows with the same name and device into one summary
// entry, so the rows keep their order and names.
export function summaryFrom(rows: Row[]): Summary | null {
	const entries: Summary["devices"] = [];
	for (const row of rows) {
		const name = row.name.trim();
		let entry = entries[entries.length - 1];
		if (entry?.deviceId !== row.deviceId || entry.displayName !== name) {
			entry = {
				deviceId: row.deviceId,
				displayName: name,
				measurementIds: []
			};
			entries.push(entry);
		}
		if (!entry.measurementIds.includes(row.measurementId)) {
			entry.measurementIds.push(row.measurementId);
		}
	}
	return entries.length > 0 ? { devices: entries } : null;
}

// Selects the device measurements shown in the asset summary and their names.
export default function AssetSummarySelection() {
	const { t } = useTranslation();
	const { draft, setDraft, path } = useOutletContext<AssetDraftContext>();
	const { devices } = useContext(AssetsContext);
	const navigate = useNavigate();
	const [rows, setRows] = useState(() => rowsFrom(draft.summary));
	const [error, setError] = useState("");
	const goBack = () => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	const device = (deviceId: string) =>
		devices.find((device) => device.id === deviceId);
	const update = (index: number, changes: Partial<Row>) => {
		setRows(
			rows.map((row, rowIndex) =>
				rowIndex === index ? { ...row, ...changes } : row
			)
		);
	};
	// A new device gets its first measurement. A name that was the name of the
	// previous device follows the device.
	const changeDevice = (index: number, row: Row, deviceId: string) => {
		const newDevice = device(deviceId);
		update(index, {
			deviceId,
			measurementId: newDevice?.measurements[0]?.id ?? "",
			...((row.name === "" ||
				row.name === device(row.deviceId)?.name) && {
				name: newDevice?.name ?? ""
			})
		});
	};
	return (
		<section>
			<ManagementHeader
				icon="summarize"
				title={t("assets.summary")}
				backPath={path}
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						if (
							rows.some(
								(row) =>
									!row.name.trim() ||
									!row.deviceId ||
									!row.measurementId
							)
						) {
							setError(t("assets.summaryIncomplete"));
							return;
						}
						setDraft((current) => ({
							...current,
							summary: summaryFrom(rows)
						}));
						goBack();
					}}
				>
					<div className="grid-item full-width">
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						{rows.length === 0 ? (
							<div className="centered margin-top">
								{t("assets.noMeasurements")}
							</div>
						) : (
							<table>
								<tbody>
									{rows.map((row, index) => {
										const number = String(index + 1);
										return (
											<tr key={index}>
												<td className="wide-cell">
													<div className="field-group">
														<input
															type="text"
															aria-label={t(
																"assets.rowName",
																{ number }
															)}
															placeholder={t(
																"common.name"
															)}
															value={row.name}
															onChange={(
																event
															) => {
																update(index, {
																	name: event
																		.target
																		.value
																});
															}}
														/>
														<div className="field-group">
															<Select
																size="small"
																inputProps={{
																	"aria-label":
																		t(
																			"assets.rowDevice",
																			{
																				number
																			}
																		)
																}}
																value={
																	row.deviceId
																}
																onChange={(
																	event
																) => {
																	changeDevice(
																		index,
																		row,
																		event
																			.target
																			.value
																	);
																}}
															>
																{devices.map(
																	(item) => (
																		<MenuItem
																			key={
																				item.id
																			}
																			value={
																				item.id
																			}
																		>
																			{
																				item.name
																			}
																		</MenuItem>
																	)
																)}
															</Select>
															<Select
																size="small"
																inputProps={{
																	"aria-label":
																		t(
																			"assets.rowMeasurement",
																			{
																				number
																			}
																		)
																}}
																value={
																	row.measurementId
																}
																onChange={(
																	event
																) => {
																	update(
																		index,
																		{
																			measurementId:
																				event
																					.target
																					.value
																		}
																	);
																}}
															>
																{(
																	device(
																		row.deviceId
																	)
																		?.measurements ??
																	[]
																).map(
																	(
																		measurement
																	) => (
																		<MenuItem
																			key={
																				measurement.id
																			}
																			value={
																				measurement.id
																			}
																		>
																			{
																				measurement.name
																			}
																		</MenuItem>
																	)
																)}
															</Select>
														</div>
													</div>
												</td>
												<td className="narrow-cell">
													<button
														type="button"
														className="danger"
														aria-label={t(
															"assets.deleteRow",
															{ number }
														)}
														onClick={() => {
															setRows(
																rows.filter(
																	(
																		_,
																		rowIndex
																	) =>
																		rowIndex !==
																		index
																)
															);
														}}
													>
														<span className="hide-on-small-screen">
															<DeleteIcon />
														</span>
														<span>
															{t("common.delete")}
														</span>
													</button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						)}
						<div className="buttons">
							<button
								type="button"
								disabled={devices.length === 0}
								onClick={() => {
									const first = devices[0];
									setRows([
										...rows,
										{
											name: first?.name ?? "",
											deviceId: first?.id ?? "",
											measurementId:
												first?.measurements[0]?.id ?? ""
										}
									]);
								}}
							>
								<AddIcon />
								<span>{t("common.add")}</span>
							</button>
						</div>
					</div>
					<div className="buttons">
						<button type="submit">
							<CheckIcon />
							<span>{t("common.accept")}</span>
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}
