import {
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync
} from "fs";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
	backupConfigFile,
	readConfigFile,
	restoreConfigFile,
	writeConfigFile
} from "../src/util/FileUtil.js";

let dir: string;
let file: string;

beforeEach(() => {
	dir = mkdtempSync(path.join(tmpdir(), "koti-"));
	file = path.join(dir, "users.json");
});

afterEach(() => {
	rmSync(dir, { recursive: true });
});

test("Writes a file, keeps its permissions and leaves no temporary file", () => {
	writeFileSync(file, "[]", { mode: 0o600 });

	writeConfigFile(file, "[1]");

	expect(readConfigFile(file)).toEqual([1]);
	expect(statSync(file).mode & 0o777).toBe(0o600);
	expect(readdirSync(dir)).toEqual(["users.json"]);
});

test("Creates a missing file", () => {
	writeConfigFile(file, "[1]");

	expect(readConfigFile(file)).toEqual([1]);
});

test("Keeps a symbolic link", () => {
	const target = path.join(dir, "target.json");
	writeFileSync(target, "[]");
	symlinkSync(target, file);

	writeConfigFile(file, "[1]");

	expect(lstatSync(file).isSymbolicLink()).toBe(true);
	expect(readFileSync(target, "utf-8")).toBe("[1]");
});

test("Keeps the old content when writing fails", () => {
	writeFileSync(file, "[]");
	// The temporary file cannot be written over a folder.
	mkdirSync(`${file}.tmp`);

	expect(() => {
		writeConfigFile(file, "[1]");
	}).toThrow();
	expect(readConfigFile(file)).toEqual([]);
});

test("Backs up and restores a file", () => {
	writeFileSync(file, "[1]", { mode: 0o600 });
	backupConfigFile(file);
	writeConfigFile(file, "[2]");

	expect(statSync(`${file}.bak`).mode & 0o777).toBe(0o600);
	restoreConfigFile(file);

	expect(readConfigFile(file)).toEqual([1]);
	expect(readConfigFile(`${file}.bak`)).toEqual([1]);
});
