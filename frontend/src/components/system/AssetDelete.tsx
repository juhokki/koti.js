import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import { deleteBlocker, type AssetDraftContext } from "./AssetManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";
import { useRestartingSave, withoutItem } from "./assetsConfig";

// The root asset and sub-assets of other assets cannot be deleted.
export default function AssetDelete() {
	const { draft, version, path, isNew } =
		useOutletContext<AssetDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const save = useRestartingSave(version);
	const unavailable = isNew
		? "Kohdetta ei löytynyt."
		: deleteBlocker(draft.id, assets);
	return (
		<DeleteConfirmation
			title="Poista kohde"
			backPath={path}
			donePath="/system/assets"
			unavailable={unavailable}
			onDelete={() => save(devices, withoutItem(assets, draft.id))}
		>
			{!unavailable && (
				<p>Haluatko varmasti poistaa kohteen {draft.name}?</p>
			)}
		</DeleteConfirmation>
	);
}
