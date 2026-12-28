import { useContext, useId } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ChecklistIcon from "@mui/icons-material/Checklist";
import InfoIcon from "@mui/icons-material/Info";
import EditIcon from "@mui/icons-material/Edit";
import SpeedIcon from "@mui/icons-material/Speed";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import type { IntegrationType } from "../../../../shared/constants";
import type { DeviceTypeDefinition } from "../../../../shared/model";
import { AssetsContext } from "../../context/AssetsContext";
import { idError, idFromName } from "./ids";
import {
	deviceDeleteBlocker,
	measurementRemoveBlocker,
	type DeviceDraftContext
} from "./DeviceManagement";
import {
	findDeviceType,
	hasMeasurements,
	integrationName,
	withDeviceId,
	withDeviceType
} from "./deviceTypes";
import DeleteButton from "../common/DeleteButton";
import FormRow from "../common/FormRow";
import IdField from "../common/IdField";
import ManagementHeader from "../common/ManagementHeader";
import SaveButton from "../common/SaveButton";
import { useSaveAssets, withItem } from "./assetsConfig";

export default function DeviceEdit() {
	const { t } = useTranslation();
	const {
		draft,
		setDraft,
		version,
		path: devicePath,
		isNew,
		deviceTypes
	} = useOutletContext<DeviceDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const navigate = useNavigate();
	const id = useId();
	// The ID of a new device is checked once a name or an ID has been given.
	const error =
		isNew && (draft.name || draft.id)
			? idError(
					draft.id,
					devices.map((device) => device.id),
					t
				)
			: "";
	const saving = useSaveAssets("/system/devices", version);
	const saveDisabledReason =
		(isNew &&
			idError(
				draft.id,
				devices.map((device) => device.id),
				t
			)) ||
		(!draft.name && t("common.nameRequired")) ||
		"";
	const definition = findDeviceType(
		deviceTypes,
		draft.integration,
		draft.type
	);
	// Measurements used in an asset summary must stay, so the device can only
	// be changed to a type that has them.
	const requiredMeasurements = draft.measurements.filter((measurement) =>
		measurementRemoveBlocker(draft.id, measurement.id, assets, t)
	);
	const allowedTypes = (integration: IntegrationType) =>
		(
			deviceTypes.find((entry) => entry.integration === integration)
				?.deviceTypes ?? []
		).filter((type) =>
			hasMeasurements(
				type,
				requiredMeasurements.map((measurement) => measurement.id)
			)
		);
	const integrationTypes =
		deviceTypes.find((entry) => entry.integration === draft.integration)
			?.deviceTypes ?? [];
	const integrationsLimited = deviceTypes.some(
		({ integration }) =>
			integration !== draft.integration &&
			allowedTypes(integration).length === 0
	);
	const typesLimited = integrationTypes.some(
		(type) => !allowedTypes(draft.integration).includes(type)
	);
	// One note below the selects explains their disabled options.
	const limitedHint =
		integrationsLimited && typesLimited
			? "devices.limitedBoth"
			: integrationsLimited
				? "devices.limitedIntegrations"
				: typesLimited
					? "devices.limitedTypes"
					: undefined;
	const requiredHint =
		limitedHint &&
		t(limitedHint, {
			measurements: requiredMeasurements
				.map((measurement) => measurement.name)
				.join(", ")
		});
	const changeType = (
		integration: IntegrationType,
		type: DeviceTypeDefinition | undefined
	) => {
		if (type) {
			setDraft(withDeviceType(draft, integration, type));
		}
	};
	const open = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	return (
		<section>
			<ManagementHeader
				icon={draft.icon}
				title={isNew ? draft.name || t("devices.new") : draft.name}
				backPath="/system/devices"
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						if (!saveDisabledReason && definition) {
							saving.save(withItem(devices, draft), assets);
						}
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<InfoIcon />
							<span>{t("common.details")}</span>
						</h3>
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						{!definition && (
							<div role="alert" className="message error">
								{t("devices.unknownType", { type: draft.type })}
							</div>
						)}
						<table className="margin-top">
							<tbody>
								<IdField
									id={`${id}-id`}
									value={draft.id}
									{...(isNew && {
										onChange: (value: string) => {
											setDraft(
												withDeviceId(draft, value)
											);
										}
									})}
								/>
								<FormRow
									id={`${id}-name`}
									label={t("common.name")}
								>
									<input
										id={`${id}-name`}
										type="text"
										value={draft.name}
										onChange={(event) => {
											const name = event.target.value;
											// New devices get their ID from the
											// name, until the ID is edited.
											const autoId =
												isNew &&
												draft.id ===
													idFromName(draft.name);
											setDraft({
												...(autoId
													? withDeviceId(
															draft,
															idFromName(name)
														)
													: draft),
												name
											});
										}}
									/>
								</FormRow>
								<FormRow
									id={`${id}-icon`}
									label={t("common.icon")}
								>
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
								<FormRow
									id={`${id}-integration`}
									label={t("devices.integration")}
								>
									<Select
										labelId={`${id}-integration-label`}
										size="small"
										fullWidth
										value={draft.integration}
										onChange={(event) => {
											const integration =
												event.target.value;
											changeType(
												integration,
												allowedTypes(integration)[0]
											);
										}}
									>
										{deviceTypes.map(({ integration }) => (
											<MenuItem
												key={integration}
												value={integration}
												disabled={
													integration !==
														draft.integration &&
													allowedTypes(integration)
														.length === 0
												}
											>
												{integrationName(integration)}
											</MenuItem>
										))}
									</Select>
								</FormRow>
								<FormRow
									id={`${id}-type`}
									label={t("devices.deviceType")}
								>
									<Select
										labelId={`${id}-type-label`}
										size="small"
										fullWidth
										value={definition ? draft.type : ""}
										onChange={(event) => {
											changeType(
												draft.integration,
												integrationTypes.find(
													(type) =>
														type.type ===
														event.target.value
												)
											);
										}}
									>
										{integrationTypes.map((type) => (
											<MenuItem
												key={type.type}
												value={type.type}
												disabled={
													!allowedTypes(
														draft.integration
													).includes(type)
												}
											>
												{type.name}
											</MenuItem>
										))}
									</Select>
									{requiredHint && (
										<div className="hint">
											{requiredHint}
										</div>
									)}
								</FormRow>
							</tbody>
						</table>
					</div>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<SpeedIcon />
							<span>{t("measurements.title")}</span>
						</h3>
						{draft.measurements.length === 0 ? (
							<div className="centered margin-top">
								{t("measurements.empty")}
							</div>
						) : (
							<table className="margin-top">
								<thead>
									<tr className="underline">
										<th>{t("common.name")}</th>
										<th className="hide-on-small-screen">
											ID
										</th>
										<th className="hide-on-small-screen">
											{t("common.type")}
										</th>
										<th className="hide-on-small-screen">
											{t("common.unit")}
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
													aria-label={t(
														"measurements.edit",
														{
															name: measurement.name
														}
													)}
													onClick={() => {
														open(
															`${devicePath}/measurements/${encodeURIComponent(measurement.id)}/edit`
														);
													}}
												>
													<EditIcon />
													<span>
														{t("common.edit")}
													</span>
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
								aria-label={t("measurements.select")}
								disabled={!definition}
								onClick={() => {
									open(`${devicePath}/measurements`);
								}}
							>
								<ChecklistIcon />
								<span>{t("common.select")}</span>
							</button>
						</div>
					</div>
					{saving.error && (
						<div
							role="alert"
							className="message error grid-item full-width"
						>
							{saving.error}
						</div>
					)}
					<div className="buttons">
						{!isNew && (
							<DeleteButton
								disabledReason={deviceDeleteBlocker(
									draft.id,
									assets,
									t
								)}
								onClick={() => {
									open(`${devicePath}/delete`);
								}}
							/>
						)}
						<SaveButton
							disabledReason={saveDisabledReason}
							disabled={!definition || saving.saving}
						/>
					</div>
				</form>
			</section>
		</section>
	);
}
