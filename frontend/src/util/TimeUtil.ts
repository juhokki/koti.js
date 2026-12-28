import type { TFunction } from "i18next";
import { getDateLocale } from "../i18n";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function timeElapsed(timestamp: number, t: TFunction) {
	if (timestamp <= 0) {
		return t("time.never");
	}

	const elapsed = Date.now() - timestamp;

	if (elapsed < MINUTE_MS) {
		return t("time.justNow");
	} else if (elapsed < HOUR_MS) {
		return t("time.minutesAgo", { count: Math.floor(elapsed / MINUTE_MS) });
	} else if (elapsed < DAY_MS) {
		return t("time.hoursAgo", { count: Math.floor(elapsed / HOUR_MS) });
	}

	return t("time.daysAgo", { count: Math.floor(elapsed / DAY_MS) });
}

export function shortDate(date: Date, language: string) {
	return date.toLocaleDateString(getDateLocale(language), {
		day: "numeric",
		month: "numeric"
	});
}

export function getStartOfDay(date: Date) {
	const startOfDay = new Date(date.getTime());
	startOfDay.setHours(0, 0, 0, 0);

	return startOfDay;
}

export function getEndOfDay(date: Date) {
	const endOfDay = new Date(date.getTime());
	endOfDay.setHours(23, 59, 59, 999);

	return endOfDay;
}

export function getStartOfWeek(date: Date) {
	const startOfWeek = getStartOfDay(date);
	const daysSinceMonday = (startOfWeek.getDay() + 6) % 7;
	startOfWeek.setDate(startOfWeek.getDate() - daysSinceMonday);

	return startOfWeek;
}

export function getEndOfWeek(date: Date) {
	const endOfWeek = getStartOfWeek(date);
	endOfWeek.setDate(endOfWeek.getDate() + 6);

	return getEndOfDay(endOfWeek);
}

export function formatTime(timestamp: number, language: string) {
	return new Date(timestamp).toLocaleTimeString(getDateLocale(language), {
		hour12: false
	});
}
