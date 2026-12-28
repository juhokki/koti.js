import {
	chmodSync,
	copyFileSync,
	existsSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from "fs";

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
function readConfigFile<T>(file: string): T {
	return JSON.parse(readFileSync(file, "utf-8")) as T;
}

// Writes to a temporary file and renames it, so that the file is always
// complete, also if the write fails or is interrupted.
function replaceFile(file: string, write: (tempFile: string) => void): void {
	const target = existsSync(file) ? realpathSync(file) : file;
	const tempFile = `${target}.tmp`;

	try {
		write(tempFile);
		renameSync(tempFile, target);
	} catch (e) {
		rmSync(tempFile, { force: true });
		throw e;
	}
}

function writeConfigFile(file: string, data: string): void {
	replaceFile(file, (tempFile) => {
		writeFileSync(tempFile, data, { flush: true });

		if (existsSync(file)) {
			chmodSync(tempFile, statSync(file).mode);
		}
	});
}

function getBackupFile(file: string): string {
	return `${file}.bak`;
}

function backupConfigFile(file: string): void {
	replaceFile(getBackupFile(file), (tempFile) => {
		copyFileSync(file, tempFile);
	});
}

function restoreConfigFile(file: string): void {
	replaceFile(file, (tempFile) => {
		copyFileSync(getBackupFile(file), tempFile);
	});
}

export { readConfigFile, writeConfigFile, backupConfigFile, restoreConfigFile };
