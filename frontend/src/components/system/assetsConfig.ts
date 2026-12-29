import { useContext, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import ConfigError from "../../api/ConfigError";
import ConflictError from "../../api/ConflictError";
import SystemApi from "../../api/SystemApi";
import { AssetsContext } from "../../context/AssetsContext";
import type { Asset, Device } from "../../../../shared/model";
import type { AssetConfig, DeviceConfig } from "../../../../shared/config";
import useGoBack from "../../hooks/useGoBack";

export function toDeviceConfig(device: Device): DeviceConfig {
	return {
		id: device.id,
		integration: device.integration,
		type: device.type,
		name: device.name,
		icon: device.icon,
		measurements: device.measurements.map((measurement) => ({
			id: measurement.id,
			name: measurement.name,
			// The server leaves this out for measurements that cannot be
			// controlled.
			...(measurement.controllable ? {} : { controllable: false }),
			actions: measurement.actions,
			alarms: measurement.alarms,
			schedules: measurement.schedules
		}))
	};
}

export function toAssetConfig(asset: Asset): AssetConfig {
	return {
		id: asset.id,
		name: asset.name,
		icon: asset.icon,
		links: asset.links,
		devices: asset.deviceIds,
		...(asset.summary && {
			summary: {
				devices: asset.summary.devices.map((entry) => ({
					id: entry.deviceId,
					name: entry.displayName,
					measurements: entry.measurementIds
				}))
			}
		})
	};
}

// The items with the item replaced, or added if it is new.
export function withItem<T extends { id: string }>(items: T[], item: T): T[] {
	return items.some((existing) => existing.id === item.id)
		? items.map((existing) => (existing.id === item.id ? item : existing))
		: [...items, item];
}

// The items without the item with the ID.
export function withoutItem<T extends { id: string }>(
	items: T[],
	id: string
): T[] {
	return items.filter((item) => item.id !== id);
}

// Saves all devices and assets. The version is that of the assets the changes
// are based on.
export function saveAssets(
	devices: Device[],
	assets: Asset[],
	version: string | undefined
) {
	return SystemApi.saveAssetsConfig(
		devices.map(toDeviceConfig),
		assets.map(toAssetConfig),
		version
	);
}

// Saves devices and assets. Once the server has accepted them, the restart
// screen is shown until the server has restarted.
export function useRestartingSave(version: string | undefined) {
	const { expectRestart } = useContext(AssetsContext);
	return async (devices: Device[], assets: Asset[]) => {
		const restarting = expectRestart?.();
		await saveAssets(devices, assets, version);
		restarting?.();
	};
}

// Why saving failed, in the language of the UI if the reason is known.
function getSaveError(e: unknown, t: TFunction): string {
	if (e instanceof ConflictError) {
		return t("assets.conflict");
	}
	if (e instanceof ConfigError) {
		return t(`configErrors.${e.code}`, { replace: e.values });
	}
	return e instanceof Error ? e.message : String(e);
}

// Saves devices and assets and returns to the list. On failure, error is a
// message with the reason.
export function useSaveAssets(listPath: string, version: string | undefined) {
	const { t } = useTranslation();
	const goBack = useGoBack();
	const saveAndRestart = useRestartingSave(version);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const save = (devices: Device[], assets: Asset[]) => {
		if (saving) {
			return;
		}
		setSaving(true);
		setError("");
		saveAndRestart(devices, assets)
			.then(() => {
				goBack(listPath);
			})
			.catch((e: unknown) => {
				setError(
					t("common.saveFailed", { reason: getSaveError(e, t) })
				);
				setSaving(false);
			});
	};
	return { saving, error, save };
}
