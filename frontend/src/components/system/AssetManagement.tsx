import { useContext, useState } from "react";
import { useParams } from "react-router-dom";
import SaveIcon from "@mui/icons-material/Save";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset, Device } from "../../interface/Asset";
import ManagementHeader from "../common/ManagementHeader";
import TreeList, { type TreeNode } from "../common/TreeList";

function assetNodes(
	assets: Asset[],
	id: string,
	ancestors: string[] = []
): TreeNode[] {
	const asset = assets.find((asset) => asset.id === id);
	if (!asset || ancestors.includes(id)) {
		return [];
	}
	const path = [...ancestors, id];
	return [
		{
			id: JSON.stringify(path),
			label: asset.name,
			icon: asset.icon,
			to:
				ancestors.length === 0
					? undefined
					: `/system/assets/${encodeURIComponent(id)}`,
			children: (asset.links ?? []).flatMap((linkedId) =>
				assetNodes(assets, linkedId, path)
			)
		}
	];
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
	const [draft, setDraft] = useState(asset);
	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
			}}
		>
			<div className="form-fields">
				<label>
					ID
					<input value={draft.id} readOnly />
				</label>
				<label>
					Nimi
					<input
						value={draft.name}
						onChange={(event) => {
							setDraft({ ...draft, name: event.target.value });
						}}
					/>
				</label>
				<label>
					Kuvake
					<input
						value={draft.icon}
						onChange={(event) => {
							setDraft({ ...draft, icon: event.target.value });
						}}
					/>
				</label>
				<label>
					Linkitetyt kohteet
					<select
						multiple
						value={draft.links ?? []}
						onChange={(event) => {
							setDraft({
								...draft,
								links: Array.from(
									event.target.selectedOptions,
									(option) => option.value
								)
							});
						}}
					>
						{assets
							.filter((candidate) => candidate.id !== asset.id)
							.map((candidate) => (
								<option key={candidate.id} value={candidate.id}>
									{candidate.name}
								</option>
							))}
					</select>
				</label>
				<label>
					Laitteet
					<select
						multiple
						value={draft.deviceIds}
						onChange={(event) => {
							setDraft({
								...draft,
								deviceIds: Array.from(
									event.target.selectedOptions,
									(option) => option.value
								)
							});
						}}
					>
						{devices.map((device) => (
							<option key={device.id} value={device.id}>
								{device.name}
							</option>
						))}
					</select>
				</label>
			</div>
			{draft.summary?.devices.map((entry, index) => (
				<fieldset key={index}>
					<legend>Yhteenveto {index + 1}</legend>
					<div className="form-fields">
						<label>
							Näyttönimi
							<input
								value={entry.displayName}
								onChange={(event) => {
									setDraft({
										...draft,
										summary: {
											devices: (
												draft.summary?.devices ?? []
											).map((item, itemIndex) =>
												itemIndex === index
													? {
															...item,
															displayName:
																event.target
																	.value
														}
													: item
											)
										}
									});
								}}
							/>
						</label>
						<label>
							Laite
							<select
								value={entry.deviceId}
								onChange={(event) => {
									setDraft({
										...draft,
										summary: {
											devices: (
												draft.summary?.devices ?? []
											).map((item, itemIndex) =>
												itemIndex === index
													? {
															...item,
															deviceId:
																event.target
																	.value,
															measurementIds: []
														}
													: item
											)
										}
									});
								}}
							>
								{devices.map((device) => (
									<option key={device.id} value={device.id}>
										{device.name}
									</option>
								))}
							</select>
						</label>
						<label>
							Mittaukset
							<select
								multiple
								value={entry.measurementIds}
								onChange={(event) => {
									const measurementIds = Array.from(
										event.target.selectedOptions,
										(option) => option.value
									);
									setDraft({
										...draft,
										summary: {
											devices: (
												draft.summary?.devices ?? []
											).map((item, itemIndex) =>
												itemIndex === index
													? {
															...item,
															measurementIds
														}
													: item
											)
										}
									});
								}}
							>
								{devices
									.find(
										(device) => device.id === entry.deviceId
									)
									?.measurements.map((measurement) => (
										<option
											key={measurement.id}
											value={measurement.id}
										>
											{measurement.name}
										</option>
									))}
							</select>
						</label>
					</div>
				</fieldset>
			))}
			<div className="buttons">
				<button type="submit" disabled>
					<SaveIcon />
					Tallenna
				</button>
			</div>
		</form>
	);
}

export default function AssetManagement() {
	const { assets, devices, loading } = useContext(AssetsContext);
	const { assetId } = useParams();
	const asset = assets.find((asset) => asset.id === assetId);
	return (
		<section>
			<ManagementHeader
				title={assetId ? (asset?.name ?? "Kohde") : "Kohteet"}
				backPath={assetId ? "/system/assets" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader" />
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
						<p>Kohdetta ei löytynyt.</p>
					)
				) : assets.some((asset) => asset.id === "root") ? (
					<TreeList
						label="Kohteet"
						nodes={assetNodes(assets, "root")}
					/>
				) : (
					<p>Juurikohdetta ei löytynyt.</p>
				)}
			</section>
		</section>
	);
}
