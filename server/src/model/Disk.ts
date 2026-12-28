import type { DiskState } from "../../../shared/api.ts";

export default class Disk implements DiskState {
	size: number;
	free: number;

	constructor(size: number, free: number) {
		this.size = size;
		this.free = free;
	}

	getSize() {
		return this.size;
	}

	getFree() {
		return this.free;
	}
}
