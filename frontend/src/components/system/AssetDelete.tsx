import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import { deleteBlocker, type AssetDraftContext } from "./AssetManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";

// Deleting is not available until asset management can save. The root asset
// and sub-assets of other assets cannot be deleted.
export default function AssetDelete() {
	const { draft, path, isNew } = useOutletContext<AssetDraftContext>();
	const { assets } = useContext(AssetsContext);
	const unavailable = isNew
		? "Kohdetta ei löytynyt."
		: deleteBlocker(draft.id, assets);
	return (
		<DeleteConfirmation
			title="Poista kohde"
			backPath={path}
			unavailable={unavailable}
		>
			{!unavailable && (
				<p>Haluatko varmasti poistaa kohteen {draft.name}?</p>
			)}
		</DeleteConfirmation>
	);
}
