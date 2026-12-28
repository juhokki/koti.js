import { useContext } from "react";
import { useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AssetsContext } from "../../context/AssetsContext";
import {
	deviceDeleteBlocker,
	type DeviceDraftContext
} from "./DeviceManagement";
import DeleteConfirmation from "../common/DeleteConfirmation";
import { useRestartingSave, withoutItem } from "./assetsConfig";

// Devices used in an asset cannot be deleted.
export default function DeviceDelete() {
	const { t } = useTranslation();
	const { draft, version, path, isNew } =
		useOutletContext<DeviceDraftContext>();
	const { assets, devices } = useContext(AssetsContext);
	const save = useRestartingSave(version);
	const unavailable = isNew
		? t("devices.notFound")
		: deviceDeleteBlocker(draft.id, assets, t);
	return (
		<DeleteConfirmation
			title={t("devices.delete")}
			backPath={path}
			donePath="/system/devices"
			unavailable={unavailable}
			onDelete={() => save(withoutItem(devices, draft.id), assets)}
		>
			{!unavailable && (
				<p>{t("devices.confirmDelete", { name: draft.name })}</p>
			)}
		</DeleteConfirmation>
	);
}
