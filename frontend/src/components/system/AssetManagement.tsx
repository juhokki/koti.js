import { useContext, useId, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import SummarizeIcon from "@mui/icons-material/Summarize";
import Icon from "@mui/material/Icon";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset, Device } from "../../interface/Asset";
import FormRow from "../common/FormRow";
import ManagementHeader from "../common/ManagementHeader";

type SummaryDevice = NonNullable<Asset["summary"]>["devices"][number];

// Assets in tree order starting from root, followed by assets that are not
// linked from root. Each asset is listed once even if linked many times.
export function orderAssets(assets: Asset[]): Asset[] {
	const ordered: Asset[] = [];
	const visit = (id: string) => {
		const asset = assets.find((asset) => asset.id === id);
		if (!asset || ordered.includes(asset)) {
			return;
		}
		ordered.push(asset);
		(asset.links ?? []).forEach(visit);
	};
	visit("root");
	assets.forEach((asset) => {
		visit(asset.id);
	});
	return ordered;
}

function names(ids: string[], items: { id: string; name: string }[]) {
	return ids
		.map((id) => items.find((item) => item.id === id)?.name ?? id)
		.join(", ");
}

function SummaryForm({
	index,
	entry,
	devices,
	onChange,
	onRemove
}: {
	index: number;
	entry: SummaryDevice;
	devices: Device[];
	onChange: (entry: SummaryDevice) => void;
	onRemove: () => void;
}) {
	const id = useId();
	const measurements =
		devices.find((device) => device.id === entry.deviceId)?.measurements ??
		[];
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<SummarizeIcon />
				<span>Yhteenveto {index + 1}</span>
			</h3>
			<table className="margin-top">
				<tbody>
					<FormRow id={`${id}-name`} label="Näyttönimi">
						<input
							id={`${id}-name`}
							type="text"
							value={entry.displayName}
							onChange={(event) => {
								onChange({
									...entry,
									displayName: event.target.value
								});
							}}
						/>
					</FormRow>
					<FormRow id={`${id}-device`} label="Laite">
						<Select
							labelId={`${id}-device-label`}
							size="small"
							fullWidth
							value={entry.deviceId}
							onChange={(event) => {
								onChange({
									...entry,
									deviceId: event.target.value,
									measurementIds: []
								});
							}}
						>
							{devices.map((device) => (
								<MenuItem key={device.id} value={device.id}>
									{device.name}
								</MenuItem>
							))}
						</Select>
					</FormRow>
					<FormRow id={`${id}-measurements`} label="Mittaukset">
						<Select
							labelId={`${id}-measurements-label`}
							size="small"
							fullWidth
							multiple
							value={entry.measurementIds}
							renderValue={(ids) => names(ids, measurements)}
							onChange={(event) => {
								const value = event.target.value;
								onChange({
									...entry,
									measurementIds:
										typeof value === "string"
											? value.split(",")
											: value
								});
							}}
						>
							{measurements.map((measurement) => (
								<MenuItem
									key={measurement.id}
									value={measurement.id}
								>
									{measurement.name}
								</MenuItem>
							))}
						</Select>
					</FormRow>
				</tbody>
			</table>
			<div className="buttons">
				<button
					type="button"
					className="danger"
					aria-label={`Poista yhteenveto ${String(index + 1)}`}
					onClick={onRemove}
				>
					<DeleteIcon />
					<span>Poista</span>
				</button>
			</div>
		</div>
	);
}

function AssetForm({
	asset,
	assets,
	devices
}: {
	asset: Asset;
	assets: Asset[];
	devices: Device[];
}) {
	const id = useId();
	const [draft, setDraft] = useState(asset);
	const summaryDevices = draft.summary?.devices ?? [];
	const setSummaryDevices = (entries: SummaryDevice[]) => {
		setDraft({ ...draft, summary: { devices: entries } });
	};
	const linkCandidates = assets.filter(
		(candidate) => candidate.id !== asset.id
	);
	return (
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
				<table className="margin-top">
					<tbody>
						<FormRow id={`${id}-id`} label="ID">
							<input
								id={`${id}-id`}
								type="text"
								value={draft.id}
								readOnly
							/>
						</FormRow>
						<FormRow id={`${id}-name`} label="Nimi">
							<input
								id={`${id}-name`}
								type="text"
								value={draft.name}
								onChange={(event) => {
									setDraft({
										...draft,
										name: event.target.value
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
						<FormRow id={`${id}-links`} label="Alikohteet">
							<Select
								labelId={`${id}-links-label`}
								size="small"
								fullWidth
								multiple
								value={draft.links ?? []}
								renderValue={(ids) =>
									names(ids, linkCandidates)
								}
								onChange={(event) => {
									const value = event.target.value;
									setDraft({
										...draft,
										links:
											typeof value === "string"
												? value.split(",")
												: value
									});
								}}
							>
								{linkCandidates.map((candidate) => (
									<MenuItem
										key={candidate.id}
										value={candidate.id}
									>
										{candidate.name}
									</MenuItem>
								))}
							</Select>
						</FormRow>
						<FormRow id={`${id}-devices`} label="Laitteet">
							<Select
								labelId={`${id}-devices-label`}
								size="small"
								fullWidth
								multiple
								value={draft.deviceIds}
								renderValue={(ids) => names(ids, devices)}
								onChange={(event) => {
									const value = event.target.value;
									setDraft({
										...draft,
										deviceIds:
											typeof value === "string"
												? value.split(",")
												: value
									});
								}}
							>
								{devices.map((device) => (
									<MenuItem key={device.id} value={device.id}>
										{device.name}
									</MenuItem>
								))}
							</Select>
						</FormRow>
					</tbody>
				</table>
			</div>
			{summaryDevices.map((entry, index) => (
				<SummaryForm
					key={index}
					index={index}
					entry={entry}
					devices={devices}
					onChange={(updated) => {
						setSummaryDevices(
							summaryDevices.map((item, itemIndex) =>
								itemIndex === index ? updated : item
							)
						);
					}}
					onRemove={() => {
						setSummaryDevices(
							summaryDevices.filter(
								(_, itemIndex) => itemIndex !== index
							)
						);
					}}
				/>
			))}
			<div className="buttons">
				<button
					type="button"
					onClick={() => {
						setSummaryDevices([
							...summaryDevices,
							{
								deviceId: devices[0]?.id ?? "",
								displayName: "",
								measurementIds: []
							}
						]);
					}}
				>
					<AddIcon />
					<span>Uusi yhteenveto</span>
				</button>
				<button type="submit" disabled>
					<SaveIcon />
					<span>Tallenna</span>
				</button>
			</div>
		</form>
	);
}

function AssetList({ assets }: { assets: Asset[] }) {
	const navigate = useNavigate();
	return (
		<div className="grid">
			<div className="grid-item full-width">
				<h3 className="centered underline">
					<AccountTreeIcon />
					<span>Kohteet</span>
				</h3>
				<table className="margin-top">
					<thead>
						<tr>
							<th>Kohde</th>
							<th className="hide-on-small-screen">Alikohteet</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{orderAssets(assets).map((asset) => (
							<tr key={asset.id}>
								<th>
									<div>
										<Icon>{asset.icon}</Icon>
										<span>{asset.name}</span>
									</div>
								</th>
								<td className="hide-on-small-screen">
									{names(asset.links ?? [], assets) || "-"}
								</td>
								<td>
									<button
										type="button"
										aria-label={`Muokkaa kohdetta ${asset.name}`}
										onClick={() => {
											Promise.resolve(
												navigate(
													`/system/assets/${encodeURIComponent(asset.id)}`
												)
											).catch(console.log);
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
			</div>
		</div>
	);
}

export default function AssetManagement() {
	const { assets, devices, loading } = useContext(AssetsContext);
	const { assetId } = useParams();
	const asset = assets.find((asset) => asset.id === assetId);
	return (
		<section>
			<ManagementHeader
				icon="account_tree"
				title={assetId ? (asset?.name ?? "Kohde") : "Kohteet"}
				backPath={assetId ? "/system/assets" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : assetId ? (
					asset ? (
						<AssetForm
							key={asset.id}
							asset={asset}
							assets={assets}
							devices={devices}
						/>
					) : (
						<div className="centered">Kohdetta ei löytynyt.</div>
					)
				) : assets.length === 0 ? (
					<div className="centered">Ei kohteita.</div>
				) : (
					<AssetList assets={assets} />
				)}
			</section>
		</section>
	);
}
