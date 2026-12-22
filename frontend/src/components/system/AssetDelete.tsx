import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { AssetsContext } from "../../context/AssetsContext";
import { parentsOf, type AssetDraftContext } from "./AssetManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";

// Deleting is not available until asset management can save. The root asset
// and sub-assets of other assets cannot be deleted.
export default function AssetDelete() {
	const { draft, path, isNew } = useOutletContext<AssetDraftContext>();
	const { assets } = useContext(AssetsContext);
	const parents = parentsOf(draft.id, assets);
	let unavailable = "";
	if (isNew) {
		unavailable = "Kohdetta ei löytynyt.";
	} else if (draft.id === "root") {
		unavailable = "Juurikohdetta ei voi poistaa.";
	} else if (parents.length > 0) {
		unavailable = `Kohdetta ei voi poistaa, koska se on alikohteena kohteissa: ${parents
			.map((parent) => parent.name)
			.join(", ")}.`;
	}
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
