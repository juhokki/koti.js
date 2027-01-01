import * as Messages from "../../../constants/Messages.ts";
import type { AlarmType } from "../../../../../shared/constants.ts";
import TriggeredAlarm from "../../../model/TriggeredAlarm.ts";
import type { AlarmConfig } from "../../../../../shared/config.ts";
import type Measurement from "../../../model/Measurement.ts";
import type Value from "../../../model/Value.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import type AlarmCheckerOptions from "./AlarmCheckerOptions.ts";
import logger from "../../../util/log/logger.ts";

export default class AlarmCheckerBase {
	services: ServiceLocator;
	onChange: (alarm: TriggeredAlarm | null, alarms: TriggeredAlarm[]) => void;
	measurements: Measurement[];
	type: AlarmType;
	alarms: Map<string, TriggeredAlarm>;
	// Times of the last notifications by alarm key.
	private readonly notifiedAt = new Map<string, number>();

	constructor(services: ServiceLocator, options: AlarmCheckerOptions) {
		this.services = services;
		this.type = options.type;
		this.measurements = this.filter(options.measurements);
		this.onChange = options.onChange;
		this.alarms = new Map();
	}

	filter(measurements: Measurement[]) {
		return measurements.filter((measurement) =>
			measurement.alarms.find(
				(alarmConfig) => alarmConfig.type === this.type
			)
		);
	}

	start() {
		this.measurements.forEach((measurement) => {
			const value = this.services
				.getDataService()
				.readLatestValue(measurement.deviceId, measurement.id);

			if (value) {
				this.getAlarmConfigs(measurement).forEach((alarm) => {
					this.checkOnStart(measurement, alarm, value);
				});
			}
		});

		this.services
			.getDataService()
			.on(Messages.VALUE_UPDATED, this.onValueUpdated.bind(this));
	}

	stop() {
		// Override in a subclass.
	}

	check(measurement: Measurement, alarm: AlarmConfig, value: Value) {
		// Override in a subclass.
	}

	// Checks the latest value from before the start.
	checkOnStart(measurement: Measurement, alarm: AlarmConfig, value: Value) {
		this.check(measurement, alarm, value);
	}

	onValueUpdated(deviceId: string, measurementId: string, value: Value) {
		const measurement = this.services
			.getAssetService()
			.getMeasurement(deviceId, measurementId);

		if (this.measurements.includes(measurement)) {
			this.getAlarmConfigs(measurement).forEach((alarm) => {
				this.check(measurement, alarm, value);
			});
		}
	}

	// A measurement can have several alarms of the same type.
	getAlarmConfigs(measurement: Measurement): AlarmConfig[] {
		return measurement.alarms.filter((alarm) => alarm.type === this.type);
	}

	trigger(measurement: Measurement, alarmConfig: AlarmConfig, time: number) {
		const key = this.getAlarmKey(measurement, alarmConfig);

		if (!this.alarms.has(key)) {
			const device = this.services
				.getAssetService()
				.getDevice(measurement.deviceId);
			const alarm = new TriggeredAlarm(
				device.id,
				device.name,
				measurement.id,
				measurement.name,
				alarmConfig.name,
				time,
				this.getType()
			);

			logger.debug(alarm, "Triggering alarm.");

			this.alarms.set(key, alarm);

			if (this.isNotificationAllowed(key, alarmConfig)) {
				this.notifiedAt.set(key, Date.now());
				this.onChange(alarm, this.getAlarms());
			} else {
				logger.debug(alarm, "Alarm notified recently, not notifying.");
				this.onChange(null, this.getAlarms());
			}
		}
	}

	private isNotificationAllowed(key: string, { minInterval }: AlarmConfig) {
		const notifiedAt = this.notifiedAt.get(key);

		return (
			minInterval === undefined ||
			notifiedAt === undefined ||
			Date.now() - notifiedAt >= minInterval
		);
	}

	getType(): AlarmType {
		return this.type;
	}

	clear(key: string) {
		if (this.alarms.has(key)) {
			logger.info(this.alarms.get(key), "Deleting alarm.");

			this.alarms.delete(key);
			this.onChange(null, this.getAlarms());
		}
	}

	getAlarms() {
		return Array.from(this.alarms.values());
	}

	getAlarmKey(measurement: Measurement, alarm: AlarmConfig) {
		const index = measurement.alarms.indexOf(alarm);

		return `${measurement.deviceId}-${measurement.id}-${String(index)}`;
	}
}
