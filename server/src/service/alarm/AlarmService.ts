import ServiceBase from "../ServiceBase.ts";
import * as Messages from "../../constants/Messages.ts";
import StaleValueAlarmChecker from "./alarmcheckers/StaleValueAlarmChecker.ts";
import ValueLowerLimitAlarmChecker from "./alarmcheckers/ValueLowerLimitAlarmChecker.ts";
import ValueUpperLimitAlarmChecker from "./alarmcheckers/ValueUpperLimitAlarmChecker.ts";
import type AlarmServiceSettings from "./AlarmServiceSettings.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import { AlarmType } from "../../../../shared/constants.ts";
import type TriggeredAlarm from "../../model/TriggeredAlarm.ts";
import type AlarmCheckerBase from "./alarmcheckers/AlarmCheckerBase.ts";
import type Measurement from "../../model/Measurement.ts";
import type AlarmCheckerOptions from "./alarmcheckers/AlarmCheckerOptions.ts";
import type ServiceParameter from "../ServiceParameter.ts";
import logger from "../../util/logger.ts";

export default class AlarmService extends ServiceBase {
	options: AlarmServiceSettings;
	alarms: Map<AlarmType, TriggeredAlarm[]>;
	alarmCheckers: AlarmCheckerBase[];

	constructor(services: ServiceLocator, options: AlarmServiceSettings) {
		super(services);

		this.options = options;
		this.alarms = new Map();
		this.alarmCheckers = [];
	}

	override getParameters(): ServiceParameter[] {
		return [
			{ name: "Active alarms count", value: this.getAlarms().length },
			{
				name: "Configured alarms count",
				value: this.alarmCheckers.length
			}
		];
	}

	override start() {
		this.buildAlarmCheckers();

		this.alarmCheckers.forEach((checker) => {
			checker.start();
		});

		return Promise.resolve();
	}

	override stop() {
		this.alarmCheckers.forEach((checker) => {
			checker.stop();
		});

		return Promise.resolve();
	}

	buildAlarmCheckers() {
		const measurements = this.services.getAssetService().getMeasurements();

		this.alarmCheckers.push(
			this.buildAlarmChecker(
				StaleValueAlarmChecker,
				AlarmType.Stale,
				measurements
			)
		);
		this.alarmCheckers.push(
			this.buildAlarmChecker(
				ValueUpperLimitAlarmChecker,
				AlarmType.ValueUpperLimit,
				measurements
			)
		);
		this.alarmCheckers.push(
			this.buildAlarmChecker(
				ValueLowerLimitAlarmChecker,
				AlarmType.ValueLowerLimit,
				measurements
			)
		);

		logger.debug(
			{
				checkerCount: this.alarmCheckers.length,
				measurementsWithAlarms: measurements.filter(
					(measurement) => measurement.alarms.length > 0
				).length
			},
			"Built alarm checkers."
		);
	}

	buildAlarmChecker(
		alarmCheckerRef: new (
			services: ServiceLocator,
			options: AlarmCheckerOptions
		) => AlarmCheckerBase,
		alarmType: AlarmType,
		measurements: Measurement[]
	): AlarmCheckerBase {
		return new alarmCheckerRef(this.services, {
			type: alarmType,
			measurements: measurements,
			onChange: (
				alarm: TriggeredAlarm | null,
				alarms: TriggeredAlarm[]
			) => {
				this.alarms.set(alarmType, alarms);
				this.onAlarmsChanged();

				if (alarm !== null) {
					this.onAlarmTriggered(alarm);
				}
			}
		});
	}

	// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
	getAlarmChecker<T extends AlarmCheckerBase>(type: AlarmType): T {
		const checker = this.alarmCheckers.find(
			(checker) => checker.type === type
		);

		if (!checker) {
			throw new Error(`Alarm checker not found.`);
		}

		return checker as T;
	}

	onAlarmTriggered(alarm: TriggeredAlarm) {
		this.emit(Messages.ALARM_TRIGGERED, alarm);
	}

	onAlarmsChanged() {
		this.emit(Messages.ALARMS, this.getAlarms());
	}

	getAlarms() {
		return Array.from(this.alarms.values()).flat();
	}
}
