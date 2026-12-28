import cron from "node-cron";
import { getTimes } from "suncalc";
import {
	ActionTrigger,
	AlarmType,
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

const sunTimes = Object.keys(getTimes(new Date(), 0, 0));

function isOneOf(values: Record<string, string>, value: unknown): boolean {
	return Object.values(values).includes(value as string);
}

function isBetween(value: unknown, min: number, max: number): boolean {
	return typeof value === "number" && value >= min && value <= max;
}

function validateAction(action: ActionConfig, place: string) {
	const fail = (message: string, cause?: unknown) =>
		new Error(
			`Invalid ${message} in action "${action.name}" of "${place}".`,
			{ cause }
		);

	if (!isOneOf(ActionTrigger, action.trigger)) {
		throw fail(`trigger "${action.trigger}"`);
	}

	if (typeof action.script !== "string") {
		throw fail("script");
	}

	try {
		new Function(action.script); // eslint-disable-line
	} catch (e) {
		throw fail(`script (${e instanceof Error ? e.message : String(e)})`, e);
	}
}

function validateAlarm(alarm: AlarmConfig, place: string) {
	const fail = (message: string) =>
		new Error(`Invalid ${message} in alarm "${alarm.name}" of "${place}".`);

	if (!isOneOf(AlarmType, alarm.type)) {
		throw fail(`type "${alarm.type}"`);
	}

	if (!Number.isFinite(alarm.limit)) {
		throw fail(`limit "${String(alarm.limit)}"`);
	}

	if (
		alarm.minInterval !== undefined &&
		!isBetween(alarm.minInterval, 0, Number.MAX_VALUE)
	) {
		throw fail(`minInterval "${String(alarm.minInterval)}"`);
	}
}

function validateSchedule(schedule: ScheduleConfig, place: string) {
	const fail = (message: string) =>
		new Error(
			`Invalid ${message} in schedule "${schedule.name}" of "${place}".`
		);

	if (!isOneOf(ScheduleType, schedule.type)) {
		throw fail(`type "${schedule.type}"`);
	}

	if (schedule.type === ScheduleType.Cron) {
		const options = schedule.options as
			Partial<CronScheduleOptions> | undefined;

		if (!cron.validate(options?.expression ?? "")) {
			throw fail("cron expression");
		}

		return;
	}

	const options = schedule.options as
		Partial<SuncalcScheduleOptions> | undefined;

	if (
		!isBetween(options?.lat, -90, 90) ||
		!isBetween(options?.lng, -180, 180)
	) {
		throw fail("location");
	}

	if (!sunTimes.includes(String(options?.property))) {
		throw fail(`sun time "${String(options?.property)}"`);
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
