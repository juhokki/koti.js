export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const MAX_TRACKED_LOGINS = 10000;

interface Failures {
	count: number;
	firstFailure: number;
}

/** Counts failed logins, to block guessing passwords. */
export default class FailedLogins {
	private readonly failures = new Map<string, Failures>();

	isBlocked(key: string): boolean {
		return (
			(this.getFailures(key, Date.now())?.count ?? 0) >= MAX_FAILED_LOGINS
		);
	}

	clear(key: string) {
		this.failures.delete(key);
	}

	add(key: string) {
		const now = Date.now();
		const failures = this.getFailures(key, now) ?? {
			count: 0,
			firstFailure: now
		};
		failures.count++;
		// Re-insert, so that the map stays ordered by the latest failure.
		this.failures.delete(key);
		this.failures.set(key, failures);

		if (this.failures.size > MAX_TRACKED_LOGINS) {
			for (const [oldKey, oldFailures] of this.failures) {
				if (now - oldFailures.firstFailure > FAILED_LOGIN_WINDOW_MS) {
					this.failures.delete(oldKey);
				}
			}
		}

		// Drop the oldest entries if there are still too many.
		for (const oldKey of this.failures.keys()) {
			if (this.failures.size <= MAX_TRACKED_LOGINS) {
				break;
			}
			this.failures.delete(oldKey);
		}
	}

	private getFailures(key: string, now: number): Failures | undefined {
		const failures = this.failures.get(key);

		if (failures && now - failures.firstFailure > FAILED_LOGIN_WINDOW_MS) {
			this.failures.delete(key);
			return undefined;
		}

		return failures;
	}
}
