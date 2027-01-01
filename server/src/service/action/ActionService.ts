import ServiceBase from "../ServiceBase.ts";
import * as Messages from "../../constants/Messages.ts";
import OnChangeActionHandler from "./actionhandler/OnChangeActionHandler.ts";
import type ActionServiceSettings from "./ActionServiceSettings.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type Device from "../../model/Device.ts";
import type ActionHandler from "./actionhandler/ActionHandler.ts";
import type Value from "../../model/Value.ts";
import ScriptContext from "./ScriptContext.ts";
import { ActionTrigger } from "../../../../shared/constants.ts";
import logger from "../../util/log/logger.ts";
import OnInitialValueActionHandler from "./actionhandler/OnInitialValueActionHandler.ts";
import type { ActionConfig } from "../../../../shared/config.ts";
import type { Parameter } from "../../../../shared/api.ts";

export default class ActionService extends ServiceBase {
	options: ActionServiceSettings;
	actionHandlers: ActionHandler[];
	context: ScriptContext;
	// Value changes received while services are still starting. They run
	// once all services have started, so that actions can use them.
	pendingChanges: { deviceId: string; measurementId: string }[] | null;

	constructor(services: ServiceLocator, options: ActionServiceSettings) {
		super(services);

		this.options = options;
		this.actionHandlers = [];
		this.context = new ScriptContext(services);
		this.pendingChanges = [];
	}

	override getParameters(): Parameter[] {
		return [{ name: "Actions count", value: this.actionHandlers.length }];
	}

	override start() {
		this.parseActions(this.services.getAssetService().getDevices());

		this.services
			.getDataService()
			.on(
				Messages.VALUE_UPDATED,
				(deviceId: string, measurementId: string, value: Value) => {
					// Scripts expect a value.
					if (value.value === null) {
						return;
					}
					if (this.pendingChanges) {
						this.pendingChanges.push({ deviceId, measurementId });
						return;
					}
					this.executeMatchingActions(
						deviceId,
						measurementId,
						ActionTrigger.OnChange
					);
				}
			);

		return Promise.resolve();
	}

	override afterStart() {
		this.services
			.getDataService()
			.readLatestValues()
			.filter(({ value }) => value !== null)
			.forEach(({ deviceId, measurementId }) => {
				this.executeMatchingActions(
					deviceId,
					measurementId,
					ActionTrigger.OnInitialValue
				);
			});

		const pendingChanges = this.pendingChanges ?? [];
		this.pendingChanges = null;
		pendingChanges.forEach(({ deviceId, measurementId }) => {
			this.executeMatchingActions(
				deviceId,
				measurementId,
				ActionTrigger.OnChange
			);
		});
	}

	parseActions(devices: Device[]) {
		devices.forEach((device) => {
			device.measurements.forEach((measurement) => {
				measurement.actions.forEach((action: ActionConfig) => {
					let handler: ActionHandler;

					try {
						switch (action.trigger) {
							case ActionTrigger.OnInitialValue:
								handler = new OnInitialValueActionHandler(
									this.services,
									device.id,
									measurement.id,
									action
								);
								break;
							case ActionTrigger.OnChange:
								handler = new OnChangeActionHandler(
									this.services,
									device.id,
									measurement.id,
									action
								);
								break;
							default:
								throw new Error(
									`Unsupported action trigger: ${String(action.trigger)}`
								);
						}
					} catch (error) {
						// A script with a syntax error is skipped, so that one
						// broken action does not stop the other actions.
						if (!(error instanceof SyntaxError)) {
							throw error;
						}
						logger.error(
							{
								err: error,
								deviceId: device.id,
								measurementId: measurement.id,
								action: action.name
							},
							`Skipped action "${action.name}" with an invalid script.`
						);
						return;
					}

					this.actionHandlers.push(handler);
					logger.debug(
						{
							deviceId: device.id,
							measurementId: measurement.id,
							action: action.name,
							trigger: action.trigger
						},
						"Registered action."
					);
				});
			});
		});
	}

	getActions() {
		return this.actionHandlers;
	}

	executeMatchingActions(
		deviceId: string,
		measurementId: string,
		trigger: ActionTrigger
	) {
		this.actionHandlers.forEach((action) => {
			if (action.matches(deviceId, measurementId, trigger)) {
				try {
					action.execute(this.context);
				} catch (error) {
					logger.error(
						error,
						`Failed to execute action "${action.name}".`
					);
				}
			}
		});
	}

	/** Runs the action manually. Returns false if not found; script errors propagate. */
	executeAction(
		deviceId: string,
		measurementId: string,
		name: string,
		trigger: string
	) {
		const action = this.actionHandlers.find(
			(handler) =>
				handler.deviceId === deviceId &&
				handler.measurementId === measurementId &&
				handler.name === name &&
				handler.trigger === trigger
		);

		if (!action) {
			return false;
		}

		logger.info(
			{ deviceId, measurementId, action: name },
			"Manually executing action."
		);
		action.execute(this.context);

		return true;
	}
}
