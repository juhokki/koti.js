import ServiceBase from "../ServiceBase.ts";
import Asset from "../../model/Asset.ts";
import Device from "../../model/Device.ts";
import Measurement from "../../model/Measurement.ts";
import DeviceOnlineStatus from "../../constants/DeviceOnlineStatus.ts";
import * as Messages from "../../constants/Messages.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type AssetServiceSettings from "./AssetServiceSettings.ts";
import type DeviceConfig from "./DeviceConfig.ts";
import IntegrationService from "../integration/IntegrationService.ts";
import type AssetConfig from "./AssetConfig.ts";
import type IntegrationType from "../../constants/IntegrationType.ts";
import { isIntegrationType } from "../../constants/IntegrationType.ts";
import { readConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/logger.ts";
import type ServiceParameter from "../ServiceParameter.ts";

export default class AssetService extends ServiceBase {
	options: AssetServiceSettings;
	devices: Device[] = [];
	assets: Asset[] = [];

	constructor(services: ServiceLocator, options: AssetServiceSettings) {
		super(services);

		this.options = options;
		this.devices = this.readDevicesFromFile();
		this.assets = this.readAssetsFromFile();
		this.validate();
	}

	override getParameters(): ServiceParameter[] {
		return [
			{ name: "Assets count", value: this.assets.length },
			{ name: "Devices count", value: this.devices.length },
			{ name: "Measurements count", value: this.getMeasurements().length }
		];
	}

	validate() {
		this.deviceIdMustBeUnique();
		this.assetIdMustBeUnique();
		this.assetDevicesMustExist();
		this.summaryReferencesMustExist();
		this.linkedAssetsMustExist();
		this.assetsMustNotContainCycles();
	}

	assetDevicesMustExist() {
		for (const asset of this.assets) {
			for (const deviceId of asset.deviceIds) {
				this.getDevice(deviceId);
			}
		}
	}

	summaryReferencesMustExist() {
		for (const asset of this.assets) {
			for (const entry of asset.summary?.devices ?? []) {
				this.getDevice(entry.deviceId);
				for (const measurementId of entry.measurementIds) {
					this.getMeasurement(entry.deviceId, measurementId);
				}
			}
		}
	}

	assetIdMustBeUnique() {
		const ids = this.assets.map((asset: Asset) => asset.id);

		if (ids.length !== new Set(ids).size) {
			throw new Error("Duplicate asset id found");
		}
	}

	linkedAssetsMustExist() {
		for (const asset of this.assets) {
			for (const linkedAssetId of asset.links) {
				if (!this.assets.some((a: Asset) => a.id === linkedAssetId)) {
					throw new Error(
						`Linked asset "${linkedAssetId}" of asset "${asset.id}" not found.`
					);
				}
			}
		}
	}

	assetsMustNotContainCycles() {
		const done = new Set<string>();

		const visit = (asset: Asset, path: string[]) => {
			if (path.includes(asset.id)) {
				throw new Error(
					`Asset cycle found: ${[...path, asset.id].join(" -> ")}`
				);
			}

			if (done.has(asset.id)) {
				return;
			}

			for (const linkedAssetId of asset.links) {
				visit(this.getAsset(linkedAssetId), [...path, asset.id]);
			}

			done.add(asset.id);
		};

		for (const asset of this.assets) {
			visit(asset, []);
		}
	}

	deviceIdMustBeUnique() {
		const deviceIds = this.devices.map((device: Device) => device.id);
		const uniqueDeviceIds = [...new Set(deviceIds)];

		// Device id must be unique.
		if (deviceIds.length !== uniqueDeviceIds.length) {
			throw new Error("Duplicate device id found");
		}
	}

	readDevicesFromFile(): Device[] {
		const config = readConfigFile<DeviceConfig[]>(this.options.devicesFile);

		return config.map((deviceConfig) => this.createDevice(deviceConfig));
	}

	// Builds a device from its configuration and the definition of its device
	// type, asked from its integration. Throws on configuration the definition
	// does not allow.
	createDevice(config: DeviceConfig): Device {
		const fail = (message: string) =>
			new Error(
				`Invalid configuration for device "${config.id}": ${message}`
			);

		// The values come from a file, so check them before use.
		const integration: unknown = config.integration;
		const type: unknown = config.type;

		if (integration === undefined) {
			throw fail(
				`missing "integration". "type" is the device type of the integration.`
			);
		}

		if (!isIntegrationType(integration)) {
			throw fail(`unknown integration ${JSON.stringify(integration)}.`);
		}

		const definition = IntegrationService.getDeviceTypes(integration).find(
			(deviceType) => deviceType.type === type
		);

		if (!definition) {
			throw fail(
				`unknown device type ${JSON.stringify(type)} for integration "${integration}".`
			);
		}

		const seen = new Set<string>();
		const measurements = config.measurements.map((measurementConfig) => {
			const measurementDefinition = definition.measurements.find(
				(measurement) => measurement.id === measurementConfig.id
			);

			if (!measurementDefinition) {
				throw fail(
					`unknown measurement "${measurementConfig.id}" for device type "${definition.type}".`
				);
			}

			if (seen.has(measurementConfig.id)) {
				throw fail(`duplicate measurement "${measurementConfig.id}".`);
			}
			seen.add(measurementConfig.id);

			if (
				measurementConfig.controllable === true &&
				!measurementDefinition.controllable
			) {
				throw fail(
					`measurement "${measurementConfig.id}" cannot be controllable.`
				);
			}

			return new Measurement(
				config.id,
				measurementDefinition.id,
				measurementConfig.name ?? measurementDefinition.name,
				measurementDefinition.type,
				measurementDefinition.unit,
				measurementDefinition.icon,
				(measurementDefinition.controllable ?? false) &&
					measurementConfig.controllable !== false,
				measurementDefinition.min,
				measurementDefinition.max,
				measurementConfig.actions,
				measurementConfig.alarms,
				measurementConfig.schedules,
				measurementDefinition.steps
			);
		});

		return new Device(
			config.id,
			integration,
			definition.type,
			config.name,
			config.icon,
			measurements
		);
	}

	readAssetsFromFile(): Asset[] {
		const config = readConfigFile<AssetConfig[]>(this.options.assetsFile);

		return config.map((assetConfig) => {
			return new Asset(
				assetConfig.id,
				assetConfig.name,
				assetConfig.icon,
				assetConfig.links ?? [],
				assetConfig.devices ?? [],
				(assetConfig.summary && {
					devices: assetConfig.summary.devices.map(
						({ id, name, measurements }) => ({
							deviceId: id,
							displayName: name,
							measurementIds: measurements
						})
					)
				}) ??
					null
			);
		});
	}

	getAssets(): Asset[] {
		return this.assets;
	}

	getAsset(assetId: string): Asset {
		const asset = this.assets.find((a: Asset) => a.id === assetId);

		if (!asset) {
			throw new Error(`Asset "${assetId}" not found.`);
		}

		return asset;
	}

	getDevices(): Device[] {
		return this.devices;
	}

	getDevicesWithIntegration(integration: IntegrationType): Device[] {
		return this.devices.filter(
			(device: Device) => device.integration === integration
		);
	}

	getDevice(deviceId: string): Device {
		const device = this.devices.find(
			(device: Device) => device.id === deviceId
		);

		if (!device) {
			throw new Error(`Device "${deviceId}" not found.`);
		}

		return device;
	}

	getMeasurements(): Measurement[] {
		const measurements = [];

		for (const device of this.getDevices()) {
			for (const measurement of device.measurements) {
				measurements.push(measurement);
			}
		}

		return measurements;
	}

	getDeviceMeasurements(deviceId: string): Measurement[] {
		return this.getDevice(deviceId).measurements;
	}

	getMeasurement(deviceId: string, measurementId: string): Measurement {
		const device = this.getDevice(deviceId);

		for (const measurement of device.measurements) {
			if (measurement.id === measurementId) {
				return measurement;
			}
		}

		throw new Error(`Measurement "${measurementId}" not found.`);
	}

	setDeviceMeasurementDisabledStatus(
		deviceId: string,
		measurementId: string,
		status: boolean
	) {
		const measurement = this.getMeasurement(deviceId, measurementId);

		if (measurement.getDisabled() !== status) {
			logger.info(
				`Setting measurement "${deviceId}/${measurementId}" disabled state to "${status ? "true" : "false"}".`
			);
			measurement.setDisabled(status);
			this.emit(Messages.MEASUREMENT_UPDATED, deviceId, measurementId);
		}
	}

	setDeviceOnlineStatus(deviceId: string, status: DeviceOnlineStatus) {
		const device = this.getDevice(deviceId);

		if (device.getOnlineStatus() !== status) {
			logger.info(
				`Setting device "${deviceId}" online state to "${status}".`
			);
			device.setOnlineStatus(status);
			this.emit(Messages.DEVICE_UPDATED, deviceId);
		}
	}
}
