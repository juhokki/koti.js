import { useContext, useId, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import Checkbox from "@mui/material/Checkbox";
import Icon from "@mui/material/Icon";
import { AssetsContext } from "../../context/AssetsContext";
import { orderAssets, type AssetDraftContext } from "./AssetManagement";
import ManagementHeader from "../common/ManagementHeader";

interface AssetSelectionProps {
	field: "links" | "deviceIds";
}

// Selects the sub-assets or devices of the asset draft.
export default function AssetSelection({ field }: AssetSelectionProps) {
	const {
		draft,
		setDraft,
		path: assetPath
	} = useOutletContext<AssetDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const navigate = useNavigate();
	const id = useId();
	const [selected, setSelected] = useState(draft[field] ?? []);
	const goBack = () => {
		Promise.resolve(navigate(assetPath)).catch(console.log);
	};
	const links = field === "links";
	const title = links ? "Alikohteet" : "Laitteet";
	const items = links
		? orderAssets(assets).filter((asset) => asset.id !== draft.id)
		: [...devices].sort(
				(first, second) =>
					first.name.localeCompare(second.name, "fi") ||
					first.id.localeCompare(second.id)
			);
	const toggle = (itemId: string, checked: boolean) => {
		setSelected((current) =>
			checked
				? [...current, itemId]
				: current.filter((selectedId) => selectedId !== itemId)
		);
	};
	return (
		<section>
			<ManagementHeader
				icon={links ? "account_tree" : "devices"}
				title={title}
				backPath={assetPath}
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						setDraft((current) => ({
							...current,
							[field]: selected
						}));
						goBack();
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<Icon>{draft.icon}</Icon>
							<span>{draft.name}</span>
						</h3>
						{items.length === 0 ? (
							<div className="centered margin-top">
								{links ? "Ei kohteita." : "Ei laitteita."}
							</div>
						) : (
							<table className="margin-top">
								<tbody>
									{items.map((item) => (
										<tr key={item.id}>
											<td className="narrow-cell">
												<Checkbox
													id={`${id}-${item.id}`}
													checked={selected.includes(
														item.id
													)}
													onChange={(event) => {
														toggle(
															item.id,
															event.target.checked
														);
													}}
												/>
											</td>
											<th>
												<label
													htmlFor={`${id}-${item.id}`}
												>
													<div>
														<Icon>{item.icon}</Icon>
														<span>{item.name}</span>
													</div>
												</label>
											</th>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>
					<div className="buttons">
						<button
							type="button"
							className="danger"
							onClick={goBack}
						>
							<CloseIcon />
							<span>Peruuta</span>
						</button>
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
