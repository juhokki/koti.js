import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AssetsContext } from "../../context/AssetsContext";
import { deleteBlocker, type AssetDraftContext } from "./AssetManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";
import { useRestartingSave, withoutItem } from "./assetsConfig";

// The root asset and sub-assets of other assets cannot be deleted.
export default function AssetDelete() {
	const { t } = useTranslation();
	const { draft, version, path, isNew } =
		useOutletContext<AssetDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const save = useRestartingSave(version);
	const unavailable = isNew
		? t("assets.notFound")
		: deleteBlocker(draft.id, assets, t);
	return (
		<DeleteConfirmation
			title={t("assets.delete")}
			backPath={path}
			donePath="/system/assets"
			unavailable={unavailable}
			onDelete={() => save(devices, withoutItem(assets, draft.id))}
		>
			{!unavailable && (
				<p>{t("assets.confirmDelete", { name: draft.name })}</p>
			)}
		</DeleteConfirmation>
	);
}
