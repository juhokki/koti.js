import type { LogEntry } from "../../../shared/api.ts";

export const LOG_BUFFER_CAPACITY = 100000;

const WARN_LEVEL = 40;
const ERROR_LEVEL = 50;

export interface LogCounts {
	warnings: number;
	// Also fatal errors.
	errors: number;
}

export class LogBuffer {
	private entries: LogEntry[];
	private readonly capacity: number;
	private head = 0;
	private count = 0;
	private counts: LogCounts = { warnings: 0, errors: 0 };

	constructor(capacity = LOG_BUFFER_CAPACITY) {
		this.capacity = capacity;
		this.entries = new Array<LogEntry>(capacity);
	}

	// Stream interface used by pino; each chunk is one NDJSON line.
	write(chunk: string): void {
		try {
			this.add(JSON.parse(chunk) as LogEntry);
		} catch {
			// Ignore non-JSON output.
		}
	}

	add(entry: LogEntry): void {
		const index = (this.head + this.count) % this.capacity;

		this.entries[index] = entry;

		if (entry.level >= ERROR_LEVEL) {
			this.counts.errors++;
		} else if (entry.level >= WARN_LEVEL) {
			this.counts.warnings++;
		}

		if (this.count < this.capacity) {
			this.count++;
		} else {
			this.head = (this.head + 1) % this.capacity;
		}
	}

	// Entries since the previous call.
	takeCounts(): LogCounts {
		const counts = this.counts;
		this.counts = { warnings: 0, errors: 0 };

		return counts;
	}

	// Oldest first.
	getAll(): LogEntry[] {
		const result: LogEntry[] = [];

		for (let i = 0; i < this.count; i++) {
			const entry = this.entries[(this.head + i) % this.capacity];

			if (entry) {
				result.push(entry);
			}
		}

		return result;
	}

	clear(): void {
		this.entries = new Array<LogEntry>(this.capacity);
		this.head = 0;
		this.count = 0;
	}
}

export const logBuffer = new LogBuffer();
