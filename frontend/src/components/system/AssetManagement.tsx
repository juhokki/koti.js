import type { TFunction } from "i18next";
import {
	useContext,
	useState,
	type Dispatch,
	type SetStateAction
} from "react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import Icon from "@mui/material/Icon";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset } from "../../../../shared/model";
import ManagementHeader from "../common/ManagementHeader";

export interface AssetDraftContext {
	draft: Asset;
	setDraft: Dispatch<SetStateAction<Asset>>;
	// Version of the assets and devices when the draft was opened.
	version: string | undefined;
	// Path of the draft's edit page.
	path: string;
	isNew: boolean;
}

const newAsset: Asset = {
	id: "",
	name: "",
	icon: "",
	links: [],
	deviceIds: [],
	summary: null
};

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
		asset.links.forEach(visit);
	};
	visit("root");
	assets.forEach((asset) => {
		visit(asset.id);
	});
	return ordered;
}

export function names(ids: string[], items: { id: string; name: string }[]) {
	return ids
		.map((id) => items.find((item) => item.id === id)?.name ?? id)
		.join(", ");
}

// Why the asset cannot be deleted, or "" if it can. The root asset and
// sub-assets of other assets cannot be deleted.
export function deleteBlocker(id: string, assets: Asset[], t: TFunction) {
	if (id === "root") {
		return t("assets.rootNotDeletable");
	}
	const parents = assets.filter((asset) => asset.links.includes(id));
	if (parents.length > 0) {
		return t("assets.inUse", {
			assets: names(
				parents.map((parent) => parent.id),
				assets
			)
		});
	}
	return "";
}

function AssetDraft({ asset, isNew }: { asset: Asset; isNew: boolean }) {
	const [draft, setDraft] = useState(asset);
	const [version] = useState(useContext(AssetsContext).version);
	const path = isNew
		? "/system/assets/new"
		: `/system/assets/${encodeURIComponent(asset.id)}`;
	return (
		<Outlet
			context={
				{
					draft,
					setDraft,
					version,
					path,
					isNew
				} satisfies AssetDraftContext
			}
		/>
	);
}

function AssetList({ assets }: { assets: Asset[] }) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<AccountTreeIcon />
				<span>{t("assets.title")}</span>
			</h3>
			<table className="margin-top">
				<thead>
					<tr className="underline">
						<th>{t("assets.asset")}</th>
						<th className="hide-on-small-screen">
							{t("assets.links")}
						</th>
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
								{names(asset.links, assets) || "-"}
							</td>
							<td className="narrow-cell">
								<button
									type="button"
									aria-label={t("assets.edit", {
										name: asset.name
									})}
									onClick={() => {
										Promise.resolve(
											navigate(
												`/system/assets/${encodeURIComponent(asset.id)}`
											)
										).catch(console.log);
									}}
								>
									<EditIcon />
									<span>{t("common.edit")}</span>
								</button>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export default function AssetManagement({
	create = false
}: {
	create?: boolean;
}) {
	const { t } = useTranslation();
	const { assets, loading } = useContext(AssetsContext);
	const { assetId } = useParams();
	const navigate = useNavigate();
	const asset = assets.find((asset) => asset.id === assetId);
	if (create && !loading) {
		return <AssetDraft key="new" asset={newAsset} isNew />;
	}
	if (assetId && asset && !loading) {
		return <AssetDraft key={asset.id} asset={asset} isNew={false} />;
	}
	return (
		<section>
			<ManagementHeader
				icon="account_tree"
				title={
					assetId || create ? t("assets.asset") : t("assets.title")
				}
				backPath={assetId || create ? "/system/assets" : "/system"}
			/>
			<section className="content">
				{loading ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : assetId ? (
					<div className="centered">{t("assets.notFound")}</div>
				) : (
					<>
						{assets.length === 0 && (
							<div className="centered">{t("assets.empty")}</div>
						)}
						<div className="grid">
							{assets.length > 0 && <AssetList assets={assets} />}
							<div className="buttons">
								<button
									type="button"
									onClick={() => {
										Promise.resolve(
											navigate("/system/assets/new")
										).catch(console.log);
									}}
								>
									<AddIcon />
									<span>{t("assets.new")}</span>
								</button>
							</div>
						</div>
					</>
				)}
			</section>
		</section>
	);
}
