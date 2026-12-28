import { createElement, type ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import {
	toAssetConfig,
	toDeviceConfig,
	useRestartingSave,
	withItem,
	withoutItem
} from "../../../src/components/system/assetsConfig";
import { AssetsContext } from "../../../src/context/AssetsContext";
import {
	ActionTrigger,
	DeviceOnlineStatus,
	DeviceType,
	IntegrationType,
	MeasurementType
} from "../../../../shared/constants";
import type { Measurement } from "../../../../shared/model";

const mockSaveAssetsConfig = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/SystemApi", () => ({
	default: { saveAssetsConfig: mockSaveAssetsConfig }
}));

const measurement = (id: string, controllable: boolean): Measurement => ({
	deviceId: "plug",
	id,
	name: `Name of ${id}`,
	type: MeasurementType.Number,
	unit: "W",
	icon: "bolt",
	controllable,
	min: undefined,
	max: undefined,
	actions: [
		{ name: "Log", trigger: ActionTrigger.OnChange, script: "return 1;" }
	],
	alarms: [],
	schedules: [],
	disabled: true
});

test("toDeviceConfig keeps only the configurable parts and turned off control", () => {
	expect(
		toDeviceConfig({
			id: "plug",
			integration: IntegrationType.ShellyIntegration,
			type: DeviceType.ShellyPlugS,
			name: "Plug",
			icon: "power",
			onlineStatus: DeviceOnlineStatus.ONLINE,
			measurements: [
				measurement("relay0", true),
				measurement("power0", false)
			]
		})
	).toEqual({
		id: "plug",
		integration: IntegrationType.ShellyIntegration,
		type: DeviceType.ShellyPlugS,
		name: "Plug",
		icon: "power",
		measurements: [
			{
				id: "relay0",
				name: "Name of relay0",
				actions: [
					{
						name: "Log",
						trigger: ActionTrigger.OnChange,
						script: "return 1;"
					}
				],
				alarms: [],
				schedules: []
			},
			{
				id: "power0",
				name: "Name of power0",
				controllable: false,
				actions: [
					{
						name: "Log",
						trigger: ActionTrigger.OnChange,
						script: "return 1;"
					}
				],
				alarms: [],
				schedules: []
			}
		]
	});
});

test("toAssetConfig maps device IDs and the summary to the config names", () => {
	expect(
		toAssetConfig({
			id: "house",
			name: "House",
			icon: "home",
			links: [],
			deviceIds: ["plug"],
			summary: {
				devices: [
					{
						deviceId: "plug",
						displayName: "Power",
						measurementIds: ["power0"]
					}
				]
			}
		})
	).toEqual({
		id: "house",
		name: "House",
		icon: "home",
		links: [],
		devices: ["plug"],
		summary: {
			devices: [{ id: "plug", name: "Power", measurements: ["power0"] }]
		}
	});
	expect(
		toAssetConfig({
			id: "room",
			name: "Room",
			icon: "home",
			links: ["closet"],
			deviceIds: [],
			summary: null
		})
	).toEqual({
		id: "room",
		name: "Room",
		icon: "home",
		links: ["closet"],
		devices: []
	});
});

test("withItem replaces an item with the same ID or adds a new one, withoutItem removes it", () => {
	const items = [
		{ id: "a", name: "A" },
		{ id: "b", name: "B" }
	];

	expect(withItem(items, { id: "b", name: "B2" })).toEqual([
		{ id: "a", name: "A" },
		{ id: "b", name: "B2" }
	]);
	expect(withItem(items, { id: "c", name: "C" })).toHaveLength(3);
	expect(withoutItem(items, "a")).toEqual([{ id: "b", name: "B" }]);
	expect(items).toHaveLength(2);
});

test("useRestartingSave starts the restart screen only when the server accepts the save", async () => {
	const accepted = vi.fn();
	const expectRestart = vi.fn(() => accepted);
	const wrapper = ({ children }: { children: ReactNode }) =>
		createElement(
			AssetsContext.Provider,
			{ value: { assets: [], devices: [], expectRestart } },
			children
		);
	const { result } = renderHook(() => useRestartingSave("version-1"), {
		wrapper
	});

	mockSaveAssetsConfig.mockRejectedValueOnce(new Error("Invalid"));
	await expect(result.current([], [])).rejects.toThrow("Invalid");
	expect(expectRestart).toHaveBeenCalledOnce();
	expect(accepted).not.toHaveBeenCalled();

	mockSaveAssetsConfig.mockResolvedValueOnce(undefined);
	await result.current([], []);
	expect(mockSaveAssetsConfig).toHaveBeenLastCalledWith([], [], "version-1");
	expect(accepted).toHaveBeenCalledOnce();
});
