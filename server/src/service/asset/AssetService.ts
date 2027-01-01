import { createHash } from "crypto";
import ServiceBase from "../ServiceBase.ts";
import Asset from "../../model/Asset.ts";
import Device from "../../model/Device.ts";
import Measurement from "../../model/Measurement.ts";
import {
	ConfigErrorCode,
	DeviceOnlineStatus,
	type IntegrationType,
	isIntegrationType
} from "../../../../shared/constants.ts";
import * as Messages from "../../constants/Messages.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type AssetServiceSettings from "./AssetServiceSettings.ts";
import type { DeviceConfig, AssetConfig } from "../../../../shared/config.ts";
import IntegrationService from "../integration/IntegrationService.ts";
import {
	backupConfigFile,
	readConfigFile,
	restoreConfigFile,
	writeConfigFile
} from "../../util/FileUtil.ts";
import logger from "../../util/log/logger.ts";
import type { Parameter } from "../../../../shared/api.ts";
import ConfigChangedError from "./ConfigChangedError.ts";
import ConfigError from "./ConfigError.ts";
import validateMeasurementItems from "./validateMeasurementItems.ts";

function findAsset(assets: Asset[], assetId: string): Asset {
	const asset = assets.find((a: Asset) => a.id === assetId);

	if (!asset) {
		throw new Error(`Asset "${assetId}" not found.`);
	}

	return asset;
}

function findDevice(devices: Device[], deviceId: string): Device {
	const device = devices.find((device: Device) => device.id === deviceId);

	if (!device) {
		throw new ConfigError(
			ConfigErrorCode.DeviceNotFound,
			`Device "${deviceId}" not found.`,
			{ device: deviceId }
		);
	}

	return device;
}

function findMeasurement(device: Device, measurementId: string): Measurement {
	const measurement = device.measurements.find(
		(measurement) => measurement.id === measurementId
	);

	if (!measurement) {
		throw new ConfigError(
			ConfigErrorCode.MeasurementNotFound,
			`Measurement "${measurementId}" not found.`,
			{ device: device.id, measurement: measurementId }
		);
	}

	return measurement;
}

// The configuration without "controllable: false" on measurements that cannot
// be controlled anyway. Only call for valid configuration.
function withoutNeedlessControl(config: DeviceConfig): DeviceConfig {
	const definition = IntegrationService.getDeviceTypes(
		config.integration
	).find((deviceType) => deviceType.type === config.type);

	return {
		...config,
		measurements: config.measurements.map((measurement) => {
			const controllable = definition?.measurements.find(
				(measurementDefinition) =>
					measurementDefinition.id === measurement.id
			)?.controllable;

			if (measurement.controllable === false && !controllable) {
				// eslint-disable-next-line @typescript-eslint/no-unused-vars
				const { controllable: _, ...rest } = measurement;
				return rest;
			}

			return measurement;
		})
	};
}

export default class AssetService extends ServiceBase {
	options: AssetServiceSettings;
	devices: Device[] = [];
	assets: Asset[] = [];
	// Identifies the configuration in use. Clients send it when saving, so
	// that they do not overwrite changes they have not seen.
	readonly version: string;

	constructor(services: ServiceLocator, options: AssetServiceSettings) {
		super(services);

		this.options = options;

		const deviceConfigs = readConfigFile<DeviceConfig[]>(
			this.options.devicesFile
		);
		const assetConfigs = readConfigFile<AssetConfig[]>(
			this.options.assetsFile
		);
		const { devices, assets } = this.build(deviceConfigs, assetConfigs);

		this.version = createHash("sha256")
			.update(JSON.stringify([deviceConfigs, assetConfigs]))
			.digest("hex");
		this.devices = devices;
		this.assets = assets;
	}

	override getParameters(): Parameter[] {
		return [
			{ name: "Assets count", value: this.assets.length },
			{ name: "Devices count", value: this.devices.length },
			{ name: "Measurements count", value: this.getMeasurements().length }
		];
	}

	// Builds devices and assets from their configuration and validates them.
	build(
		deviceConfigs: DeviceConfig[],
		assetConfigs: AssetConfig[]
	): { devices: Device[]; assets: Asset[] } {
		const devices = deviceConfigs.map((deviceConfig) =>
			this.createDevice(deviceConfig)
		);
		const assets = assetConfigs.map((assetConfig) =>
			this.createAsset(assetConfig)
		);

		this.validate(devices, assets);

		return { devices, assets };
	}

	// Saves the configuration of devices and assets and restarts Koti, as
	// the services read it only when they start. Throws on an invalid
	// configuration, or when it is based on another version than the current
	// one, without saving anything. The previous files are kept as backups.
	saveConfig(
		deviceConfigs: DeviceConfig[],
		assetConfigs: AssetConfig[],
		version: unknown
	) {
		if (version !== this.version) {
			throw new ConfigChangedError();
		}

		this.build(deviceConfigs, assetConfigs);
		validateMeasurementItems(deviceConfigs);

		backupConfigFile(this.options.devicesFile);
		backupConfigFile(this.options.assetsFile);

		try {
			writeConfigFile(
				this.options.devicesFile,
				JSON.stringify(
					deviceConfigs.map((config) =>
						withoutNeedlessControl(config)
					),
					null,
					"\t"
				)
			);
			writeConfigFile(
				this.options.assetsFile,
				JSON.stringify(assetConfigs, null, "\t")
			);
		} catch (e) {
			// The files refer to each other, do not leave only one of them new.
			this.restoreConfig();
			throw e;
		}

		logger.info("Saved devices and assets, restarting.");

		this.services.requestRestart();
	}

	// Restores the files saved before the last saveConfig.
	restoreConfig() {
		restoreConfigFile(this.options.devicesFile);
		restoreConfigFile(this.options.assetsFile);
		logger.info("Restored the previous devices and assets.");
	}

	validate(devices: Device[], assets: Asset[]) {
		this.deviceIdMustBeUnique(devices);
		this.assetIdMustBeUnique(assets);
		this.assetDevicesMustExist(devices, assets);
		this.summaryReferencesMustExist(devices, assets);
		this.linkedAssetsMustExist(assets);
		this.assetsMustNotContainCycles(assets);
	}

	assetDevicesMustExist(devices: Device[], assets: Asset[]) {
		for (const asset of assets) {
			for (const deviceId of asset.deviceIds) {
				findDevice(devices, deviceId);
			}
		}
	}

	summaryReferencesMustExist(devices: Device[], assets: Asset[]) {
		for (const asset of assets) {
			for (const entry of asset.summary?.devices ?? []) {
				const device = findDevice(devices, entry.deviceId);

				for (const measurementId of entry.measurementIds) {
					findMeasurement(device, measurementId);
				}
			}
		}
	}

	assetIdMustBeUnique(assets: Asset[]) {
		const ids = assets.map((asset: Asset) => asset.id);

		if (ids.length !== new Set(ids).size) {
			throw new ConfigError(
				ConfigErrorCode.DuplicateAssetId,
				"Duplicate asset id found"
			);
		}
	}

	linkedAssetsMustExist(assets: Asset[]) {
		for (const asset of assets) {
			for (const linkedAssetId of asset.links) {
				if (!assets.some((a: Asset) => a.id === linkedAssetId)) {
					throw new ConfigError(
						ConfigErrorCode.LinkedAssetNotFound,
						`Linked asset "${linkedAssetId}" of asset "${asset.id}" not found.`,
						{ linkedAsset: linkedAssetId, asset: asset.id }
					);
				}
			}
		}
	}

	assetsMustNotContainCycles(assets: Asset[]) {
		const done = new Set<string>();

		const visit = (asset: Asset, path: string[]) => {
			if (path.includes(asset.id)) {
				const cycle = [...path, asset.id].join(" -> ");
				throw new ConfigError(
					ConfigErrorCode.AssetCycle,
					`Asset cycle found: ${cycle}`,
					{ cycle }
				);
			}

			if (done.has(asset.id)) {
				return;
			}

			for (const linkedAssetId of asset.links) {
				visit(findAsset(assets, linkedAssetId), [...path, asset.id]);
			}

			done.add(asset.id);
		};

		for (const asset of assets) {
			visit(asset, []);
		}
	}

	deviceIdMustBeUnique(devices: Device[]) {
		const deviceIds = devices.map((device: Device) => device.id);
		const uniqueDeviceIds = [...new Set(deviceIds)];

		// Device id must be unique.
		if (deviceIds.length !== uniqueDeviceIds.length) {
			throw new ConfigError(
				ConfigErrorCode.DuplicateDeviceId,
				"Duplicate device id found"
			);
		}
	}

	// Builds a device from its configuration and the definition of its device
	// type, asked from its integration. Throws on configuration the definition
	// does not allow.
	createDevice(config: DeviceConfig): Device {
		const fail = (
			code: ConfigErrorCode,
			message: string,
			values: Record<string, string> = {}
		) =>
			new ConfigError(
				code,
				`Invalid configuration for device "${config.id}": ${message}`,
				{ device: config.id, ...values }
			);

		// The values come from a file, so check them before use.
		const integration: unknown = config.integration;
		const type: unknown = config.type;

		if (integration === undefined) {
			throw fail(
				ConfigErrorCode.MissingIntegration,
				`missing "integration". "type" is the device type of the integration.`
			);
		}

		if (!isIntegrationType(integration)) {
			throw fail(
				ConfigErrorCode.UnknownIntegration,
				`unknown integration ${JSON.stringify(integration)}.`,
				{ integration: config.integration }
			);
		}

		const definition = IntegrationService.getDeviceTypes(integration).find(
			(deviceType) => deviceType.type === type
		);

		if (!definition) {
			throw fail(
				ConfigErrorCode.UnknownDeviceType,
				`unknown device type ${JSON.stringify(type)} for integration "${integration}".`,
				{ type: config.type, integration }
			);
		}

		const seen = new Set<string>();
		const measurements = config.measurements.map((measurementConfig) => {
			const measurementDefinition = definition.measurements.find(
				(measurement) => measurement.id === measurementConfig.id
			);

			if (!measurementDefinition) {
				throw fail(
					ConfigErrorCode.UnknownMeasurement,
					`unknown measurement "${measurementConfig.id}" for device type "${definition.type}".`,
					{ measurement: measurementConfig.id, type: definition.type }
				);
			}

			if (seen.has(measurementConfig.id)) {
				throw fail(
					ConfigErrorCode.DuplicateMeasurement,
					`duplicate measurement "${measurementConfig.id}".`,
					{ measurement: measurementConfig.id }
				);
			}
			seen.add(measurementConfig.id);

			if (
				measurementConfig.controllable === true &&
				!measurementDefinition.controllable
			) {
				throw fail(
					ConfigErrorCode.NotControllable,
					`measurement "${measurementConfig.id}" cannot be controllable.`,
					{ measurement: measurementConfig.id }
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

	createAsset(assetConfig: AssetConfig): Asset {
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
	}

	getAssets(): Asset[] {
		return this.assets;
	}

	getAsset(assetId: string): Asset {
		return findAsset(this.assets, assetId);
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
		return findDevice(this.devices, deviceId);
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
		return findMeasurement(this.getDevice(deviceId), measurementId);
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
