import { existsSync } from "fs";
import type { AnalyticsState, Finding } from "../../../../shared/api.ts";
import { readConfigFile, writeConfigFile } from "../../util/FileUtil.ts";
import logger from "../../util/log/logger.ts";

export const MAX_FINDINGS = 200;

interface FindingFile {
	lastCheck: AnalyticsState["lastCheck"];
	// End of the time that has been checked successfully.
	checkedUntil: number | null;
	// Newest first.
	findings: Finding[];
}

/** Findings and the state of the checks, saved to a file. */
export default class FindingStore {
	private readonly file: string;
	private data: FindingFile;

	constructor(file: string) {
		this.file = file;
		this.data = this.read();
	}

	get lastCheck() {
		return this.data.lastCheck;
	}

	get checkedUntil() {
		return this.data.checkedUntil;
	}

	get findings() {
		return this.data.findings;
	}

	addCheck(time: number, findings: Finding[]): void {
		this.data = {
			lastCheck: { time, failed: false },
			checkedUntil: time,
			findings: [...findings, ...this.data.findings].slice(
				0,
				MAX_FINDINGS
			)
		};
		this.write();
	}

	addFailedCheck(time: number): void {
		this.data = { ...this.data, lastCheck: { time, failed: true } };
		this.write();
	}

	// Without a readable file the findings start from empty, as they are not
	// worth preventing Koti from starting.
	private read(): FindingFile {
		const empty = { lastCheck: null, checkedUntil: null, findings: [] };

		if (!existsSync(this.file)) {
			return empty;
		}

		try {
			return {
				...empty,
				...readConfigFile<Partial<FindingFile>>(this.file)
			};
		} catch (e) {
			logger.error(e, "Failed to read the findings of the analytics.");
			return empty;
		}
	}

	private write(): void {
		try {
			writeConfigFile(this.file, JSON.stringify(this.data, null, "\t"));
		} catch (e) {
			logger.error(e, "Failed to save the findings of the analytics.");
		}
	}
}
