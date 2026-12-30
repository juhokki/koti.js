import * as Messages from "../../../constants/Messages.ts";
import AlarmCheckerBase from "./AlarmCheckerBase.ts";
import type ServiceLocator from "../../ServiceLocator.ts";
import type AlarmCheckerOptions from "./AlarmCheckerOptions.ts";
import type { AlarmConfig } from "../../../../../shared/config.ts";
import type Value from "../../../model/Value.ts";
import type Measurement from "../../../model/Measurement.ts";

// A longer delay makes setTimeout run immediately.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export default class StaleValueAlarmChecker extends AlarmCheckerBase {
	timeouts: Map<string, NodeJS.Timeout>;

	constructor(services: ServiceLocator, options: AlarmCheckerOptions) {
		super(services, options);

		this.timeouts = new Map();
	}

	override start() {
		super.start();

		this.services
			.getDataService()
			.on(Messages.VALUE_REPEATED, this.onValueUpdated.bind(this));
	}

	override stop() {
		super.stop();

		this.timeouts.forEach((timeoutId) => {
			clearTimeout(timeoutId);
		});

		this.timeouts.clear();
	}

	// The time of the latest value is its last change, as repeated values are
	// not written to the database. Give the measurement the whole limit to
	// report again.
	override checkOnStart(measurement: Measurement, alarm: AlarmConfig) {
		this.queue(measurement, alarm, Date.now() + alarm.limit);
	}

	override check(measurement: Measurement, alarm: AlarmConfig, value: Value) {
		// Nothing was reported.
		if (value.value === null) {
			return;
		}

		const deadline = value.time + alarm.limit;

		if (Date.now() > deadline) {
			// Limit has already passed, trigger alarm now.
			this.trigger(measurement, alarm, value.time);
		} else {
			// Clear existing alarm (if any).
			this.clear(this.getAlarmKey(measurement, alarm));
			this.queue(measurement, alarm, deadline);
		}
	}

	queue(measurement: Measurement, alarm: AlarmConfig, deadline: number) {
		const key = this.getAlarmKey(measurement, alarm);
		const left = deadline - Date.now();

		this.timeouts.set(
			key,
			setTimeout(
				() => {
					this.timeouts.delete(key);

					if (left > MAX_TIMEOUT_MS) {
						this.queue(measurement, alarm, deadline);
					} else {
						this.trigger(measurement, alarm, Date.now());
					}
				},
				Math.min(left, MAX_TIMEOUT_MS)
			)
		);
	}

	override clear(key: string) {
		super.clear(key);

		if (this.timeouts.has(key)) {
			clearTimeout(this.timeouts.get(key));
			this.timeouts.delete(key);
		}
	}

	getTimeouts() {
		return Array.from(this.timeouts.values());
	}
}
