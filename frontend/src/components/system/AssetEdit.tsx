import { useContext, useId, type ReactNode } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import ChecklistIcon from "@mui/icons-material/Checklist";
import DevicesIcon from "@mui/icons-material/Devices";
import InfoIcon from "@mui/icons-material/Info";
import SummarizeIcon from "@mui/icons-material/Summarize";
import Icon from "@mui/material/Icon";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset, Device } from "../../../../shared/model";
import {
	deleteBlocker,
	names,
	type AssetDraftContext
} from "./AssetManagement";
import { idError, idFromName } from "./ids";
import DeleteButton from "../common/DeleteButton";
import FormRow from "../common/FormRow";
import IdField from "../common/IdField";
import ManagementHeader from "../common/ManagementHeader";
import SaveButton from "../common/SaveButton";
import { useSaveAssets, withItem } from "./assetsConfig";

type SummaryDevice = NonNullable<Asset["summary"]>["devices"][number];

// The measurements shown in the asset summary, edited on their own page.
function SummaryCard({
	entries,
	devices,
	onSelect
}: {
	entries: SummaryDevice[];
	devices: Device[];
	onSelect: () => void;
}) {
	const { t } = useTranslation();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<SummarizeIcon />
				<span>{t("assets.summary")}</span>
			</h3>
			{entries.length === 0 ? (
				<div className="centered margin-top">
					{t("assets.noMeasurements")}
				</div>
			) : (
				<table className="margin-top">
					<thead>
						<tr className="underline">
							<th>{t("common.name")}</th>
							<th>{t("devices.device")}</th>
							<th>{t("assets.measurements")}</th>
						</tr>
					</thead>
					<tbody>
						{entries.map((entry, index) => {
							const device = devices.find(
								(device) => device.id === entry.deviceId
							);
							return (
								<tr key={index}>
									<th>{entry.displayName}</th>
									<td>{device?.name ?? entry.deviceId}</td>
									<td>
										{names(
											entry.measurementIds,
											device?.measurements ?? []
										)}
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
					aria-label={t("assets.selectSummary")}
					onClick={onSelect}
				>
					<ChecklistIcon />
					<span>{t("common.select")}</span>
				</button>
			</div>
		</div>
	);
}

// A card listing the sub-assets or devices of the asset, with a button that
// opens their selection page.
function RelationCard({
	icon,
	title,
	column,
	items,
	empty,
	selectLabel,
	onSelect
}: {
	icon: ReactNode;
	title: string;
	// Heading of the item column.
	column: string;
	items: { id: string; name: string; icon: string }[];
	empty: string;
	// Accessible label of the select button.
	selectLabel: string;
	onSelect: () => void;
}) {
	const { t } = useTranslation();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				{icon}
				<span>{title}</span>
			</h3>
			{items.length === 0 ? (
				<div className="centered margin-top">{empty}</div>
			) : (
				<table className="margin-top">
					<thead>
						<tr className="underline">
							<th>{column}</th>
						</tr>
					</thead>
					<tbody>
						{items.map((item) => (
							<tr key={item.id}>
								<th>
									<div>
										<Icon>{item.icon}</Icon>
										<span>{item.name}</span>
									</div>
								</th>
							</tr>
						))}
					</tbody>
				</table>
			)}
			<div className="buttons">
				<button
					type="button"
					aria-label={selectLabel}
					onClick={onSelect}
				>
					<ChecklistIcon />
					<span>{t("common.select")}</span>
				</button>
			</div>
		</div>
	);
}

// Items in the order of the IDs. Unknown IDs are shown as such.
function resolve(
	ids: string[],
	items: { id: string; name: string; icon: string }[]
) {
	return ids.map(
		(id) =>
			items.find((item) => item.id === id) ?? { id, name: id, icon: "" }
	);
}

export default function AssetEdit() {
	const { t } = useTranslation();
	const {
		draft,
		setDraft,
		version,
		path: assetPath,
		isNew
	} = useOutletContext<AssetDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const navigate = useNavigate();
	const id = useId();
	// The ID of a new asset is checked once a name has been given.
	const error =
		isNew && draft.name
			? idError(
					draft.id,
					assets.map((asset) => asset.id),
					t
				)
			: "";
	const saving = useSaveAssets("/system/assets", version);
	const saveDisabledReason =
		(isNew &&
			idError(
				draft.id,
				assets.map((asset) => asset.id),
				t
			)) ||
		(!draft.name && t("common.nameRequired")) ||
		"";
	const open = (path: string) => {
		Promise.resolve(navigate(path)).catch(console.log);
	};
	const summaryDevices = draft.summary?.devices ?? [];
	return (
		<section>
			<ManagementHeader
				icon={draft.icon}
				title={isNew ? draft.name || t("assets.new") : draft.name}
				backPath="/system/assets"
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						if (!saveDisabledReason) {
							saving.save(devices, withItem(assets, draft));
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
						<table className="margin-top">
							<tbody>
								<IdField id={`${id}-id`} value={draft.id} />
								<FormRow
									id={`${id}-name`}
									label={t("common.name")}
								>
									<input
										id={`${id}-name`}
										type="text"
										value={draft.name}
										onChange={(event) => {
											// New assets get their ID from the name.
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
							</tbody>
						</table>
					</div>
					<RelationCard
						icon={<AccountTreeIcon />}
						title={t("assets.links")}
						column={t("assets.asset")}
						items={resolve(draft.links, assets)}
						empty={t("assets.noLinks")}
						selectLabel={t("assets.selectLinks")}
						onSelect={() => {
							open(`${assetPath}/links`);
						}}
					/>
					<RelationCard
						icon={<DevicesIcon />}
						title={t("devices.title")}
						column={t("devices.device")}
						items={resolve(draft.deviceIds, devices)}
						empty={t("devices.empty")}
						selectLabel={t("assets.selectDevices")}
						onSelect={() => {
							open(`${assetPath}/devices`);
						}}
					/>
					<SummaryCard
						entries={summaryDevices}
						devices={devices}
						onSelect={() => {
							open(`${assetPath}/summary`);
						}}
					/>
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
								disabledReason={deleteBlocker(
									draft.id,
									assets,
									t
								)}
								onClick={() => {
									open(`${assetPath}/delete`);
								}}
							/>
						)}
						<SaveButton
							disabledReason={saveDisabledReason}
							disabled={saving.saving}
						/>
					</div>
				</form>
			</section>
		</section>
	);
}
