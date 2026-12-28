import {
	MatterClient,
	type MatterNode,
	type NodesChangedDetail,
	type WebSocketLike
} from "@matter-server/ws-client";
import WebSocket from "ws";
import DeviceOnlineStatus from "../../../constants/DeviceOnlineStatus.ts";
import DeviceType from "../../../constants/DeviceType.ts";
import IntegrationType from "../../../constants/IntegrationType.ts";
import Value from "../../../model/Value.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import IntegrationBase from "../IntegrationBase.ts";
import type MatterIntegrationSettings from "./MatterIntegrationConfig.ts";
import logger from "../../../util/logger.ts";
import type IntegrationParameter from "../IntegrationParameter.ts";
import MatterCluster, {
	type MatterMeasurementAddress
} from "./cluster/MatterCluster.ts";
import OnOffCluster from "./cluster/OnOffCluster.ts";
import LevelControlCluster from "./cluster/LevelControlCluster.ts";
import ColorControlCluster from "./cluster/ColorControlCluster.ts";
import MeasurementType from "../../../constants/MeasurementType.ts";
import type DeviceTypeDefinition from "../DeviceTypeDefinition.ts";

const RECONNECT_MAX_DELAY_MS = 30_000;

interface MatterDeviceAddress {
	deviceId: string;
	nodeId: string;
}

export default class MatterIntegration extends IntegrationBase {
	// Measurement IDs are endpointId-clusterId-attributeId on endpoint 1.
	static override getDeviceTypes(): DeviceTypeDefinition[] {
		return [
			{
				type: DeviceType.MatterLight,
				name: "Light",
				measurements: [
					{
						id: "1-6-0",
						name: "State",
						type: MeasurementType.Boolean,
						unit: "",
						icon: "power_settings_new",
						controllable: true
					},
					{
						id: "1-8-0",
						name: "Brightness",
						type: MeasurementType.Number,
						unit: "",
						icon: "brightness_4",
						controllable: true,
						min: 4,
						max: 254
					},
					{
						id: "1-768-0",
						name: "Hue",
						type: MeasurementType.Number,
						unit: "",
						icon: "sensors",
						controllable: true,
						min: 0,
						max: 254
					},
					{
						id: "1-768-1",
						name: "Saturation",
						type: MeasurementType.Number,
						unit: "",
						icon: "sensors",
						controllable: true,
						min: 0,
						max: 254
					},
					{
						id: "1-768-7",
						name: "Color temperature",
						type: MeasurementType.Number,
						unit: "mireds",
						icon: "thermostat",
						controllable: true,
						steps: [153, 250, 370]
					}
				]
			}
		];
	}

	options: MatterIntegrationSettings;
	client: MatterClient;
	private stopped = true;
	private reconnectAttempts = 0;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private matterDevices: MatterDeviceAddress[] = [];
	private readonly clusters: MatterCluster[] = [
		new OnOffCluster(),
		new LevelControlCluster(),
		new ColorControlCluster()
	];
	private unsubscribeNodesChanged: (() => void) | null = null;
	private unsubscribeConnectionLost: (() => void) | null = null;
	private unsubscribeServerShutdown: (() => void) | null = null;

	constructor(services: ServiceLocator, options: MatterIntegrationSettings) {
		super(services);

		this.options = options;
		this.client = new MatterClient(
			options.websocketUrl,
			(url) => new WebSocket(url) as unknown as WebSocketLike
		);
	}

	override getParameters(): IntegrationParameter[] {
		return [
			{ name: "Server URL", value: this.options.serverUrl },
			{
				name: "Connected nodes count",
				value: Object.values(this.client.nodes).filter(
					(node) => node.available
				).length
			}
		];
	}

	override async start() {
		this.matterDevices = this.getConfiguredMatterDevices();
		this.stopped = false;
		this.markConfiguredDevicesOffline();
		this.unsubscribeNodesChanged = this.client.addEventListener(
			"nodes_changed",
			(detail) => {
				void this.handleNodesChanged(detail).catch((error: unknown) => {
					logger.error(error, "Failed to handle Matter node change.");
				});
			}
		);
		this.unsubscribeConnectionLost = this.client.addEventListener(
			"connection_lost",
			() => {
				this.handleConnectionLost();
			}
		);
		this.unsubscribeServerShutdown = this.client.addEventListener(
			"server_shutdown",
			() => {
				this.handleConnectionLost();
			}
		);

		await this.connectAndListen();
	}

	override stop(): Promise<void> {
		this.stopped = true;
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.unsubscribeNodesChanged?.();
		this.unsubscribeNodesChanged = null;
		this.unsubscribeConnectionLost?.();
		this.unsubscribeConnectionLost = null;
		this.unsubscribeServerShutdown?.();
		this.unsubscribeServerShutdown = null;
		this.client.disconnect();
		return Promise.resolve();
	}

	private async connectAndListen() {
		if (this.shouldStop()) {
			return;
		}

		try {
			await this.client.startListening();
			if (this.shouldStop()) {
				return;
			}
			this.reconnectAttempts = 0;
			for (const node of Object.values(this.client.nodes)) {
				await this.syncNode(node);
			}
		} catch (error) {
			logger.error(error, "Failed to connect to the Matter server.");
			this.scheduleReconnect();
		}
	}

	private handleConnectionLost() {
		logger.debug("Matter server connection lost.");
		this.markConfiguredDevicesOffline();
		this.scheduleReconnect();
	}

	private shouldStop() {
		return this.stopped;
	}

	private scheduleReconnect() {
		if (this.stopped || this.reconnectTimer) {
			return;
		}

		const delay = Math.min(
			1_000 * 2 ** this.reconnectAttempts,
			RECONNECT_MAX_DELAY_MS
		);
		this.reconnectAttempts += 1;
		logger.debug(
			{ attempt: this.reconnectAttempts, delayMs: delay },
			"Scheduling Matter reconnect."
		);
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			void this.connectAndListen();
		}, delay);
	}

	private async handleNodesChanged(detail: NodesChangedDetail) {
		const nodeKey = String(detail.nodeId);
		if (detail.reason === "node_removed") {
			logger.debug({ nodeId: nodeKey }, "Matter node removed.");
			this.setNodeDevicesOnlineStatus(
				nodeKey,
				DeviceOnlineStatus.OFFLINE
			);
			return;
		}

		const node = this.client.nodes[nodeKey];
		if (!node) {
			return;
		}

		if (detail.reason === "attribute_updated") {
			await this.handleAttributeUpdate(node, detail.attributeKey);
			return;
		}

		await this.syncNode(node);
	}

	private async syncNode(node: MatterNode) {
		const nodeKey = String(node.node_id);
		logger.debug(
			{ nodeId: nodeKey, available: node.available },
			"Syncing Matter node."
		);
		this.setNodeDevicesOnlineStatus(
			nodeKey,
			node.available
				? DeviceOnlineStatus.ONLINE
				: DeviceOnlineStatus.OFFLINE
		);

		if (!node.available) {
			return;
		}

		for (const mapping of this.getNodeMappings(nodeKey)) {
			await this.writeCurrentValues(mapping.deviceId, node.attributes);
		}
	}

	private async writeCurrentValues(
		deviceId: string,
		attributes: MatterNode["attributes"]
	) {
		const values: Value[] = [];
		for (const measurement of this.getMeasurementAddresses(deviceId)) {
			const cluster = this.getCluster(measurement.clusterId);
			const value = cluster?.parseValue(
				measurement.attributeId,
				attributes[this.toAttributePath(measurement)]
			);
			if (value === undefined) {
				continue;
			}
			values.push(new Value(deviceId, measurement.measurementId, value));
		}

		await this.services.getDataService().write(values);
	}

	private async handleAttributeUpdate(
		node: MatterNode,
		attributeKey: string
	) {
		const mapping = this.matterDevices.find(
			(candidate) => candidate.nodeId === String(node.node_id)
		);
		if (!mapping || !node.available) {
			return;
		}
		const measurement = this.getMeasurementAddresses(mapping.deviceId).find(
			(candidate) => this.toAttributePath(candidate) === attributeKey
		);
		if (!measurement) {
			return;
		}

		const cluster = this.getCluster(measurement.clusterId);
		const value = cluster?.parseValue(
			measurement.attributeId,
			node.attributes[attributeKey]
		);
		if (value === undefined) {
			return;
		}

		await this.services
			.getDataService()
			.write([
				new Value(mapping.deviceId, measurement.measurementId, value)
			]);
	}

	private markConfiguredDevicesOffline() {
		for (const device of this.services
			.getAssetService()
			.getDevicesWithIntegration(IntegrationType.MatterIntegration)) {
			this.setDeviceOnlineStatus(device.id, DeviceOnlineStatus.OFFLINE);
		}
	}

	private setNodeDevicesOnlineStatus(
		nodeId: string,
		status: DeviceOnlineStatus
	) {
		for (const mapping of this.getNodeMappings(nodeId)) {
			this.setDeviceOnlineStatus(mapping.deviceId, status);
		}
	}

	private setDeviceOnlineStatus(
		deviceId: string,
		status: DeviceOnlineStatus
	) {
		try {
			this.services
				.getAssetService()
				.setDeviceOnlineStatus(deviceId, status);
		} catch (error) {
			logger.warn(error, `Matter device ${deviceId} is not configured.`);
		}
	}

	private getNodeMappings(nodeId: string) {
		return this.matterDevices.filter((device) => device.nodeId === nodeId);
	}

	private getCluster(clusterId: number) {
		return this.clusters.find((cluster) => cluster.clusterId === clusterId);
	}

	private getConfiguredMatterDevices(): MatterDeviceAddress[] {
		return this.services
			.getAssetService()
			.getDevicesWithIntegration(IntegrationType.MatterIntegration)
			.flatMap((device) => {
				if (!/^\d+$/.test(device.id)) {
					logger.warn(
						`Ignoring Matter device with invalid node ID "${device.id}".`
					);
					return [];
				}
				const nodeId = BigInt(device.id).toString();

				return [
					{
						deviceId: device.id,
						nodeId
					}
				];
			});
	}

	private getMeasurementAddresses(
		deviceId: string
	): MatterMeasurementAddress[] {
		return this.services
			.getAssetService()
			.getDeviceMeasurements(deviceId)
			.flatMap((measurement) => {
				const match = /^(\d+)-(\d+)-(\d+)$/.exec(measurement.id);
				const endpointPart = match?.[1];
				const clusterPart = match?.[2];
				const attributePart = match?.[3];
				const endpointId = Number(endpointPart);
				const clusterId = Number(clusterPart);
				const attributeId = Number(attributePart);
				if (
					!endpointPart ||
					!clusterPart ||
					!attributePart ||
					!Number.isSafeInteger(endpointId) ||
					endpointId > 65_534 ||
					!Number.isSafeInteger(clusterId) ||
					clusterId > 0xffff_ffff ||
					!Number.isSafeInteger(attributeId) ||
					attributeId > 0xffff_ffff
				) {
					logger.warn(
						`Ignoring Matter measurement with invalid ID "${measurement.id}" for device "${deviceId}"; expected endpointId-clusterId-attributeId.`
					);
					return [];
				}
				return [
					{
						measurementId: measurement.id,
						endpointId,
						clusterId,
						attributeId
					}
				];
			});
	}

	private toAttributePath(measurement: MatterMeasurementAddress) {
		return `${String(measurement.endpointId)}/${String(measurement.clusterId)}/${String(measurement.attributeId)}`;
	}

	private toMatterNodeId(nodeId: string): number | bigint {
		const value = BigInt(nodeId);
		return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value;
	}

	override async control(
		deviceId: string,
		measurementId: string,
		value: Value
	): Promise<void> {
		const mapping = this.matterDevices.find(
			(candidate) => candidate.deviceId === deviceId
		);
		if (!mapping) {
			throw new Error(`Matter device ${deviceId} not commissioned`);
		}

		const node = this.client.nodes[mapping.nodeId];
		if (!node?.available) {
			throw new Error(`Matter device ${deviceId} is not available`);
		}

		const nodeId = this.toMatterNodeId(mapping.nodeId);
		const measurement = this.getMeasurementAddresses(deviceId).find(
			(address) => address.measurementId === measurementId
		);
		if (!measurement) {
			throw new Error(`Unrecognized Matter measurement ${measurementId}`);
		}

		const cluster = this.getCluster(measurement.clusterId);
		if (!cluster) {
			throw new Error(`Unrecognized measurement type ${measurementId}`);
		}
		await cluster.control(this.client, nodeId, measurement, value.value);
	}
}
