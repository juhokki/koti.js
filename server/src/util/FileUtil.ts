import { copyFileSync, readFileSync, writeFileSync } from "fs";

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
function readConfigFile<T>(file: string): T {
	return JSON.parse(readFileSync(file, "utf-8")) as T;
}

function writeConfigFile(file: string, data: string): void {
	writeFileSync(file, data);
}

function getBackupFile(file: string): string {
	return `${file}.bak`;
}

function backupConfigFile(file: string): void {
	copyFileSync(file, getBackupFile(file));
}

function restoreConfigFile(file: string): void {
	copyFileSync(getBackupFile(file), file);
}

export { readConfigFile, writeConfigFile, backupConfigFile, restoreConfigFile };
