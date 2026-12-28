import cron from "node-cron";
import { getTimes } from "suncalc";
import {
	ActionTrigger,
	AlarmType,
	ConfigErrorCode,
	ScheduleType
} from "../../../../shared/constants.ts";
import type {
	CronScheduleOptions,
	SuncalcScheduleOptions,
	DeviceConfig,
	ActionConfig,
	AlarmConfig,
	ScheduleConfig
} from "../../../../shared/config.ts";
import ConfigError from "./ConfigError.ts";

const sunTimes = Object.keys(getTimes(new Date(), 0, 0));

function isOneOf(values: Record<string, string>, value: unknown): boolean {
	return Object.values(values).includes(value as string);
}

function isBetween(value: unknown, min: number, max: number): boolean {
	return typeof value === "number" && value >= min && value <= max;
}

function validateAction(action: ActionConfig, place: string) {
	const fail = (
		code: ConfigErrorCode,
		message: string,
		value = "",
		cause?: unknown
	) =>
		new ConfigError(
			code,
			`Invalid ${message} in action "${action.name}" of "${place}".`,
			{ name: action.name, place, value },
			cause
		);

	if (!isOneOf(ActionTrigger, action.trigger)) {
		throw fail(
			ConfigErrorCode.InvalidActionTrigger,
			`trigger "${action.trigger}"`,
			action.trigger
		);
	}

	if (typeof action.script !== "string") {
		throw fail(ConfigErrorCode.InvalidActionScript, "script");
	}

	try {
		new Function(action.script); // eslint-disable-line
	} catch (e) {
		const reason = e instanceof Error ? e.message : String(e);
		throw fail(
			ConfigErrorCode.ActionScriptSyntaxError,
			`script (${reason})`,
			reason,
			e
		);
	}
}

function validateAlarm(alarm: AlarmConfig, place: string) {
	const fail = (code: ConfigErrorCode, message: string, value: string) =>
		new ConfigError(
			code,
			`Invalid ${message} "${value}" in alarm "${alarm.name}" of "${place}".`,
			{ name: alarm.name, place, value }
		);

	if (!isOneOf(AlarmType, alarm.type)) {
		throw fail(ConfigErrorCode.InvalidAlarmType, "type", alarm.type);
	}

	if (!Number.isFinite(alarm.limit)) {
		throw fail(
			ConfigErrorCode.InvalidAlarmLimit,
			"limit",
			String(alarm.limit)
		);
	}

	if (
		alarm.minInterval !== undefined &&
		!isBetween(alarm.minInterval, 0, Number.MAX_VALUE)
	) {
		throw fail(
			ConfigErrorCode.InvalidAlarmMinInterval,
			"minInterval",
			String(alarm.minInterval)
		);
	}
}

function validateSchedule(schedule: ScheduleConfig, place: string) {
	const fail = (code: ConfigErrorCode, message: string, value = "") =>
		new ConfigError(
			code,
			`Invalid ${message} in schedule "${schedule.name}" of "${place}".`,
			{ name: schedule.name, place, value }
		);

	if (!isOneOf(ScheduleType, schedule.type)) {
		throw fail(
			ConfigErrorCode.InvalidScheduleType,
			`type "${schedule.type}"`,
			schedule.type
		);
	}

	if (schedule.type === ScheduleType.Cron) {
		const options = schedule.options as
			Partial<CronScheduleOptions> | undefined;

		if (!cron.validate(options?.expression ?? "")) {
			throw fail(
				ConfigErrorCode.InvalidCronExpression,
				"cron expression"
			);
		}

		return;
	}

	const options = schedule.options as
		Partial<SuncalcScheduleOptions> | undefined;

	if (
		!isBetween(options?.lat, -90, 90) ||
		!isBetween(options?.lng, -180, 180)
	) {
		throw fail(ConfigErrorCode.InvalidLocation, "location");
	}

	if (!sunTimes.includes(String(options?.property))) {
		const property = String(options?.property);
		throw fail(
			ConfigErrorCode.InvalidSunTime,
			`sun time "${property}"`,
			property
		);
	}
}

/**
 * Checks the actions, alarms and schedules of measurements. An invalid one
 * could otherwise stop Koti from starting.
 */
export default function validateMeasurementItems(
	deviceConfigs: DeviceConfig[]
) {
	for (const device of deviceConfigs) {
		for (const measurement of device.measurements) {
			const place = `${device.id}/${measurement.id}`;

			for (const action of measurement.actions ?? []) {
				validateAction(action, place);
			}
			for (const alarm of measurement.alarms ?? []) {
				validateAlarm(alarm, place);
			}
			for (const schedule of measurement.schedules ?? []) {
				validateSchedule(schedule, place);
			}
		}
	}
}
