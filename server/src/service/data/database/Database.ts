import type Value from "../../../model/Value.ts";

export default interface Database {
	start(): Promise<void>;
	stop(): Promise<void>;
	readLatestValues(): Promise<Value[]>;
	readValueRange(
		deviceId: string,
		startTime: number,
		endTime: number
	): Promise<Value[]>;
	write(values: Value[]): Promise<void>;
	// True when a write failed because the database could not be reached, so
	// that the same values can be written later.
	isUnavailableError(error: unknown): boolean;
}
