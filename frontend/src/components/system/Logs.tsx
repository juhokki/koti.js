import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import FeedIcon from "@mui/icons-material/Feed";
import LogsApi from "../../api/LogsApi";
import { LogEntry, LogLevelName } from "../../../../shared/api";
import { LOG_LEVELS } from "../../../../shared/constants";
import {
	formatTime,
	getEndOfDay,
	getStartOfDay,
	shortDate
} from "../../util/TimeUtil";
import useGoBack from "../../hooks/useGoBack";

const LEVEL_NAMES = new Map<number, string>(
	Object.entries(LOG_LEVELS).map(([name, level]) => [level, name])
);
const LEVELS: LogLevelName[] = ["debug", "info", "warn", "error"];
const STANDARD_FIELDS = ["level", "time", "msg", "err", "pid", "hostname"];

function levelName(level: number): string {
	return LEVEL_NAMES.get(level) ?? String(level);
}

function getExtraFields(entry: LogEntry): string | undefined {
	const extra = Object.fromEntries(
		Object.entries(entry).filter(([key]) => !STANDARD_FIELDS.includes(key))
	);

	return Object.keys(extra).length > 0
		? JSON.stringify(extra, null, 2)
		: undefined;
}

export default function Logs() {
	const { t, i18n } = useTranslation();
	const goBack = useGoBack();

	const [levels, setLevels] = useState<LogLevelName[]>([
		"info",
		"warn",
		"error"
	]);
	const [date, setDate] = useState(new Date());
	const [entries, setEntries] = useState<LogEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);

	const startDate = getStartOfDay(date);
	const endDate = getEndOfDay(date);
	const start = startDate.getTime();
	const end = endDate.getTime();
	const isToday = start === getStartOfDay(new Date()).getTime();

	useEffect(() => {
		setError(false);
		if (levels.length === 0) {
			setEntries([]);
			setLoading(false);
			return;
		}
		setLoading(true);

		LogsApi.getLogs(start, end, levels)
			.then((page) => {
				setEntries(page.entries);
			})
			.catch((e: unknown) => {
				setEntries([]);
				setError(true);
				console.log(e);
			})
			.finally(() => {
				setLoading(false);
			});
	}, [start, end, levels]);

	const changeDay = (change: number) => {
		const newDate = new Date(date.getTime());
		newDate.setDate(newDate.getDate() + change);
		setDate(newDate);
	};

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack("/system");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<FeedIcon />
						<span>{t("logs.title")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label={t("logs.previousDay")}
							onClick={() => {
								changeDay(-1);
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>{shortDate(date, i18n.language)}</div>
					<div className="right">
						{!isToday && (
							<IconAction
								label={t("logs.nextDay")}
								onClick={() => {
									changeDay(1);
								}}
							>
								<ChevronRightIcon />
							</IconAction>
						)}
					</div>
				</h2>
			</section>
			<section className="content">
				<div className="centered margin-bottom">
					{LEVELS.map((levelName) => {
						const enabled = levels.includes(levelName);

						return (
							<button
								key={levelName}
								type="button"
								className={enabled ? "" : "inactive"}
								aria-label={t("logs.showLevel", {
									level: levelName
								})}
								onClick={() => {
									setLevels((currentLevels) =>
										enabled
											? currentLevels.filter(
													(level) =>
														level !== levelName
												)
											: [...currentLevels, levelName]
									);
								}}
							>
								{levelName}
							</button>
						);
					})}
				</div>
				{error && (
					<div className="centered">{t("common.fetchFailed")}</div>
				)}
				<div className="grid">
					{!loading &&
						!error &&
						entries.length === 0 &&
						levels.length > 0 && (
							<div className="grid-item full-width centered">
								{t("logs.empty")}
							</div>
						)}
					{entries.map((entry, i) => (
						<div className="grid-item full-width" key={i}>
							<div
								className="underline"
								style={{
									display: "flex",
									padding: "var(--spacing)"
								}}
							>
								<span>
									{formatTime(entry.time, i18n.language)}
								</span>
								<span style={{ marginLeft: "auto" }}>
									{levelName(entry.level)}
								</span>
							</div>
							<div style={{ padding: "var(--spacing)" }}>
								<span>{entry.msg}</span>
								{getExtraFields(entry) && (
									<div className="grid-sub-item">
										{getExtraFields(entry)}
									</div>
								)}
								{entry.err?.stack && (
									<div className="grid-sub-item">
										{entry.err.stack}
									</div>
								)}
							</div>
						</div>
					))}
				</div>
				{loading && (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				)}
				{!loading && !error && levels.length === 0 && (
					<div className="centered">{t("logs.noLevels")}</div>
				)}
			</section>
		</section>
	);
}
