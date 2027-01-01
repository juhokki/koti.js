/** Local time of the server, e.g. 2027-01-31 14:05:00. */
export function formatLocalTime(time: number): string {
	return new Date(time).toLocaleString("sv-SE");
}

/** Reads the same format, and ISO 8601. A date alone is local midnight. */
export function parseLocalTime(text: string): number {
	const iso = text.trim().replace(" ", "T");
	// Without a time JavaScript would read a date as UTC.
	const time = new Date(iso.includes("T") ? iso : `${iso}T00:00`).getTime();

	if (Number.isNaN(time)) {
		throw new Error(`Invalid time "${text}".`);
	}

	return time;
}
