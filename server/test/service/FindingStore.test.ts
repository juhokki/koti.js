import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Finding } from "../../../shared/api.ts";
import FindingStore, {
	MAX_FINDINGS
} from "../../src/service/analytics/FindingStore.js";
import logger from "../../src/util/log/logger.js";

let dir: string;
let file: string;

beforeEach(() => {
	dir = mkdtempSync(path.join(tmpdir(), "koti-findings-"));
	file = path.join(dir, "analytics.json");
	vi.spyOn(logger, "error").mockImplementation(() => undefined);
});

afterEach(() => {
	rmSync(dir, { recursive: true });
	vi.restoreAllMocks();
});

const createFinding = (id: string) => ({ id }) as Finding;

test("Starts empty without a file, and saves checks", () => {
	const store = new FindingStore(file);
	expect(store.lastCheck).toBeNull();
	expect(store.findings).toEqual([]);

	store.addCheck(1, [createFinding("a")]);
	store.addCheck(2, [createFinding("b")]);
	store.addFailedCheck(3);

	const saved = new FindingStore(file);
	expect(saved.findings.map(({ id }) => id)).toEqual(["b", "a"]);
	expect(saved.lastCheck).toEqual({ time: 3, failed: true });
	expect(saved.checkedUntil).toBe(2);
});

test("Keeps only the newest findings", () => {
	const store = new FindingStore(file);
	for (let i = 0; i <= MAX_FINDINGS; i++) {
		store.addCheck(i, [createFinding(String(i))]);
	}

	expect(store.findings).toHaveLength(200);
	expect(store.findings[0]?.id).toBe("200");
});

test("An invalid file is logged and the findings start from empty", () => {
	writeFileSync(file, "not json");

	expect(new FindingStore(file).findings).toEqual([]);
	expect(logger.error).toHaveBeenCalled();
});

test("A failure to save is logged", () => {
	const store = new FindingStore(path.join(dir, "missing", "file.json"));
	store.addCheck(1, [createFinding("a")]);

	expect(logger.error).toHaveBeenCalled();
	expect(store.findings).toHaveLength(1);
	expect(() => readFileSync(file)).toThrow();
});
