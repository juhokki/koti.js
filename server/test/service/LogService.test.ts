import { expect, test } from "vitest";
import LogService from "../../src/service/log/LogService.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import { LogBuffer } from "../../src/util/log/LogBuffer.js";

function createService(levels: number[]) {
	const buffer = new LogBuffer(10);
	levels.forEach((level, index) => {
		buffer.add({ level, time: index + 1, msg: String(index + 1) });
	});

	return new LogService(new ServiceLocator(), buffer);
}

const getMessages = (
	service: LogService,
	start: number,
	end: number,
	levels: number[]
) => service.getLogs({ start, end, levels }).entries.map(({ msg }) => msg);

test("Returns logs newest first", () => {
	const service = createService([30, 30, 30]);

	expect(getMessages(service, 0, 10, [30])).toEqual(["3", "2", "1"]);
});

test("Filters logs by time and level", () => {
	const service = createService([30, 50, 40, 50]);

	expect(getMessages(service, 2, 3, [30, 40, 50])).toEqual(["3", "2"]);
	expect(getMessages(service, 0, 10, [40])).toEqual(["3"]);
	expect(getMessages(service, 0, 10, [])).toEqual([]);
	expect(getMessages(createService([]), 0, 10, [30])).toEqual([]);
});

test("Counts warnings and errors of a time range", () => {
	const service = createService([10, 30, 40, 40, 50, 60]);

	expect(service.getCounts(0, 10)).toEqual({ warnings: 2, errors: 2 });
	expect(service.getCounts(0, 10)).toEqual({ warnings: 2, errors: 2 });
	expect(service.getCounts(4, 5)).toEqual({ warnings: 1, errors: 1 });
	expect(service.getCounts(7, 10)).toEqual({ warnings: 0, errors: 0 });
});

test("Reports the number of entries and its maximum", () => {
	expect(createService([30, 40]).getParameters()).toEqual([
		{ name: "Log entries count", value: 2 },
		{ name: "Maximum log entries", value: 10 }
	]);
});

test("Tells when the log begins", () => {
	expect(createService([]).getBeginning()).toBeNull();
	expect(createService([30, 50]).getBeginning()).toBe(1);
	// The oldest entries have been dropped.
	expect(
		createService(Array.from({ length: 12 }, () => 30)).getBeginning()
	).toBe(3);
});
