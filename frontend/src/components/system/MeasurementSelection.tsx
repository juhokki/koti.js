import { useContext, useId, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CheckIcon from "@mui/icons-material/Check";
import Checkbox from "@mui/material/Checkbox";
import Icon from "@mui/material/Icon";
import DisabledTooltip from "../common/DisabledTooltip";
import { AssetsContext } from "../../context/AssetsContext";
import {
	measurementRemoveBlocker,
	type DeviceDraftContext
} from "./DeviceManagement";
import { findDeviceType, measurementFrom } from "./deviceTypes";
import ManagementHeader from "../common/ManagementHeader";

// A measurement can't be unselected while something uses it. The reason is
// shown as a tooltip.
function MeasurementCheckbox({
	id,
	checked,
	blocker,
	onChange
}: {
	id: string;
	checked: boolean;
	blocker: string;
	onChange: (checked: boolean) => void;
}) {
	const locked = checked && Boolean(blocker);
	const checkbox = (
		<Checkbox
			id={id}
			checked={checked}
			disabled={locked}
			onChange={(event) => {
				onChange(event.target.checked);
			}}
		/>
	);
	return locked ? (
		<DisabledTooltip title={blocker}>{checkbox}</DisabledTooltip>
	) : (
		checkbox
	);
}

// Selects the measurements of the device draft from its device type.
export default function MeasurementSelection() {
	const { t } = useTranslation();
	const {
		draft,
		setDraft,
		path: devicePath,
		deviceTypes
	} = useOutletContext<DeviceDraftContext>();
	const { assets } = useContext(AssetsContext);
	const navigate = useNavigate();
	const id = useId();
	const [selected, setSelected] = useState(
		draft.measurements.map((measurement) => measurement.id)
	);
	const goBack = () => {
		Promise.resolve(navigate(devicePath)).catch(console.log);
	};
	const definitions =
		findDeviceType(deviceTypes, draft.integration, draft.type)
			?.measurements ?? [];
	const toggle = (measurementId: string, checked: boolean) => {
		setSelected((current) =>
			checked
				? [...current, measurementId]
				: current.filter((selectedId) => selectedId !== measurementId)
		);
	};
	return (
		<section>
			<ManagementHeader
				icon="speed"
				title={t("measurements.title")}
				backPath={devicePath}
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						setDraft((current) => ({
							...current,
							measurements: definitions
								.filter((definition) =>
									selected.includes(definition.id)
								)
								.map((definition) =>
									measurementFrom(
										definition,
										current.id,
										current.measurements.find(
											(measurement) =>
												measurement.id === definition.id
										)
									)
								)
						}));
						goBack();
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<Icon>{draft.icon}</Icon>
							<span>{draft.name}</span>
						</h3>
						{definitions.length === 0 ? (
							<div className="centered margin-top">
								{t("measurements.empty")}
							</div>
						) : (
							<table className="margin-top">
								<tbody>
									{definitions.map((definition) => (
										<tr key={definition.id}>
											<td className="narrow-cell">
												<MeasurementCheckbox
													id={`${id}-${definition.id}`}
													checked={selected.includes(
														definition.id
													)}
													blocker={measurementRemoveBlocker(
														draft.id,
														definition.id,
														assets,
														t
													)}
													onChange={(checked) => {
														toggle(
															definition.id,
															checked
														);
													}}
												/>
											</td>
											<th>
												<label
													htmlFor={`${id}-${definition.id}`}
												>
													<div>
														<Icon>
															{definition.icon}
														</Icon>
														<span>
															{draft.measurements.find(
																(measurement) =>
																	measurement.id ===
																	definition.id
															)?.name ??
																definition.name}
														</span>
													</div>
												</label>
											</th>
											<td className="hide-on-small-screen">
												{definition.id}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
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
