import type Value from "../../../model/Value.ts";

export interface ValueSummary {
	// Start of the period.
	time: number;
	// Null when the values are not numbers.
	average: number | null;
	min: number | null;
	max: number | null;
	count: number;
}

export default interface Database {
	start(): Promise<void>;
	stop(): Promise<void>;
	readLatestValues(): Promise<Value[]>;
	readValueRange(
		deviceId: string,
		startTime: number,
		endTime: number
	): Promise<Value[]>;
	// The newest values of a measurement, newest first.
	readMeasurementValues(
		deviceId: string,
		measurementId: string,
		startTime: number,
		endTime: number,
		limit: number
	): Promise<Value[]>;
	// Periods of the given length from the start time, oldest first. Periods
	// without values are left out. The end time is not included.
	readSummary(
		deviceId: string,
		measurementId: string,
		startTime: number,
		endTime: number,
		intervalMs: number
	): Promise<ValueSummary[]>;
	write(values: Value[]): Promise<void>;
	// True when a write failed because the database could not be reached, so
	// that the same values can be written later.
	isUnavailableError(error: unknown): boolean;
}
