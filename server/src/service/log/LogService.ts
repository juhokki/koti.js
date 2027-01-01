import type { LogPage, Parameter } from "../../../../shared/api.ts";
import { LOG_LEVELS } from "../../../../shared/constants.ts";
import { logBuffer, type LogBuffer } from "../../util/log/LogBuffer.ts";
import ServiceBase from "../ServiceBase.ts";
import type ServiceLocator from "../ServiceLocator.ts";

export interface LogQuery {
	start: number;
	end: number;
	levels: number[];
}

export interface LogCounts {
	warnings: number;
	// Also fatal errors.
	errors: number;
}

/** Reads the log entries that the logger keeps in memory. */
export default class LogService extends ServiceBase {
	private readonly buffer: LogBuffer;

	constructor(services: ServiceLocator, buffer: LogBuffer = logBuffer) {
		super(services);

		this.buffer = buffer;
	}

	override getParameters(): Parameter[] {
		return [
			{ name: "Log entries count", value: this.buffer.size },
			{ name: "Maximum log entries", value: this.buffer.capacity }
		];
	}

	// Time of the oldest entry. The entries are lost when Koti is restarted.
	getBeginning(): number | null {
		return this.buffer.getAll()[0]?.time ?? null;
	}

	// Newest first. The start and the end are included.
	getLogs({ start, end, levels }: LogQuery): LogPage {
		const entries = this.buffer
			.getAll()
			.filter(
				({ level, time }) =>
					levels.includes(level) && time >= start && time <= end
			);

		return { entries: entries.reverse() };
	}

	// The start and the end are included.
	getCounts(start: number, end: number): LogCounts {
		const counts: LogCounts = { warnings: 0, errors: 0 };

		for (const { level, time } of this.buffer.getAll()) {
			if (time < start || time > end) {
				continue;
			}

			if (level >= LOG_LEVELS.error) {
				counts.errors++;
			} else if (level >= LOG_LEVELS.warn) {
				counts.warnings++;
			}
		}

		return counts;
	}
}
