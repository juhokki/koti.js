import type { ParseKeys } from "i18next";
import { useId, useState, type ReactNode } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import CheckIcon from "@mui/icons-material/Check";
import InfoIcon from "@mui/icons-material/Info";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import {
	ActionTrigger,
	MeasurementType,
	ScheduleType,
	AlarmType
} from "../../../../shared/constants";
import type {
	ActionConfig,
	AlarmConfig,
	CronScheduleOptions,
	ScheduleConfig,
	SuncalcScheduleOptions
} from "../../../../shared/config";
import type { Measurement, ValueType } from "../../../../shared/model";
import type { MeasurementDraftContext } from "./MeasurementEdit";
import { triggerLabels } from "../devices/DeviceActions";
import DeleteButton from "../common/DeleteButton";
import DeleteConfirmation from "../common/DeleteConfirmation";
import FormRow from "../common/FormRow";
import ManagementHeader from "../common/ManagementHeader";
import useGoBack from "../../hooks/useGoBack";

// Translation keys of the texts.
export const alarmTypeLabels: Record<AlarmType, ParseKeys> = {
	[AlarmType.ValueUpperLimit]: "alarms.upperLimit",
	[AlarmType.ValueLowerLimit]: "alarms.lowerLimit",
	[AlarmType.Stale]: "alarms.stale"
};

const scheduleTypeLabels: Record<ScheduleType, ParseKeys> = {
	[ScheduleType.Cron]: "schedules.cron",
	[ScheduleType.Suncalc]: "schedules.suncalc"
};

// Sun times of suncalc.
const sunTimes = [
	"sunrise",
	"sunriseEnd",
	"goldenHourEnd",
	"solarNoon",
	"goldenHour",
	"sunsetStart",
	"sunset",
	"dusk",
	"nauticalDusk",
	"night",
	"nadir",
	"nightEnd",
	"nauticalDawn",
	"dawn"
];

type ItemKind = "alarms" | "actions" | "schedules";

const kinds: Record<
	ItemKind,
	{
		icon: string;
		title: ParseKeys;
		newTitle: ParseKeys;
		deleteTitle: ParseKeys;
		notFound: ParseKeys;
		question: `${ItemKind}.confirmDelete`;
	}
> = {
	alarms: {
		icon: "notifications",
		title: "alarms.alarm",
		newTitle: "alarms.new",
		deleteTitle: "alarms.delete",
		notFound: "alarms.notFound",
		question: "alarms.confirmDelete"
	},
	actions: {
		icon: "auto_awesome",
		title: "actions.action",
		newTitle: "actions.new",
		deleteTitle: "actions.delete",
		notFound: "actions.notFound",
		question: "actions.confirmDelete"
	},
	schedules: {
		icon: "schedule",
		title: "schedules.schedule",
		newTitle: "schedules.new",
		deleteTitle: "schedules.delete",
		notFound: "schedules.notFound",
		question: "schedules.confirmDelete"
	}
};

// The alarm, action or schedule of the URL in the measurement draft. The
// index "new" adds an item.
function useItem<K extends ItemKind>(kind: K) {
	const { measurement, setMeasurement, path } =
		useOutletContext<MeasurementDraftContext>();
	const { index = "" } = useParams();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const isNew = index === "new";
	const position = isNew ? -1 : Number(index);
	const existing = measurement[kind][position] as
		Measurement[K][number] | undefined;
	const editPath = `${path}/edit`;
	const go = (to: string) => {
		Promise.resolve(navigate(to)).catch(console.log);
	};
	return {
		kind,
		isNew,
		existing,
		found: isNew || existing !== undefined,
		measurement,
		editPath,
		itemPath: `${path}/${kind}/${index}`,
		go,
		save: (item: Measurement[K][number]) => {
			setMeasurement((current) => ({
				...current,
				[kind]: isNew
					? [...current[kind], item]
					: current[kind].map((entry, entryIndex) =>
							entryIndex === position ? item : entry
						)
			}));
			goBack(editPath);
		},
		remove: () => {
			setMeasurement((current) => ({
				...current,
				[kind]: current[kind].filter(
					(_, entryIndex) => entryIndex !== position
				)
			}));
		}
	};
}

type Item = Omit<ReturnType<typeof useItem>, "save">;

// The page of an alarm, action or schedule with its form rows.
function ItemForm({
	item,
	error,
	onSubmit,
	children
}: {
	item: Item;
	error: string;
	onSubmit: () => void;
	children: ReactNode;
}) {
	const { t } = useTranslation();
	const kind = kinds[item.kind];
	if (!item.found) {
		return (
			<section>
				<ManagementHeader
					title={t(kind.title)}
					backPath={item.editPath}
				/>
				<section className="content">
					<div className="centered">{t(kind.notFound)}</div>
				</section>
			</section>
		);
	}
	return (
		<section>
			<ManagementHeader
				icon={kind.icon}
				title={
					item.isNew
						? t(kind.newTitle)
						: (item.existing?.name ?? t(kind.title))
				}
				backPath={item.editPath}
			/>
			<section className="content">
				<form
					className="grid"
					onSubmit={(event) => {
						event.preventDefault();
						onSubmit();
					}}
				>
					<div className="grid-item full-width">
						<h3 className="centered underline">
							<InfoIcon />
							<span>{t("common.details")}</span>
						</h3>
						{error && (
							<div role="alert" className="message error">
								{error}
							</div>
						)}
						<table className="margin-top">
							<tbody>{children}</tbody>
						</table>
					</div>
					<div className="buttons">
						{!item.isNew && (
							<DeleteButton
								onClick={() => {
									item.go(`${item.itemPath}/delete`);
								}}
							/>
						)}
						<button type="submit">
							<CheckIcon />
							<span>{t("common.accept")}</span>
						</button>
					</div>
				</form>
			</section>
		</section>
	);
}

function TextRow({
	id,
	label,
	value,
	onChange,
	type = "text",
	placeholder
}: {
	id: string;
	label: string;
	value: string;
	onChange: (value: string) => void;
	type?: "text" | "number";
	placeholder?: string;
}) {
	return (
		<FormRow id={id} label={label}>
			<input
				id={id}
				type={type}
				step="any"
				placeholder={placeholder}
				value={value}
				onChange={(event) => {
					onChange(event.target.value);
				}}
			/>
		</FormRow>
	);
}

function SelectRow<T extends string>({
	id,
	label,
	value,
	options,
	onChange
}: {
	id: string;
	label: string;
	value: T;
	options: [T, string][];
	onChange: (value: T) => void;
}) {
	return (
		<FormRow id={id} label={label}>
			<Select
				labelId={`${id}-label`}
				size="small"
				fullWidth
				value={value}
				onChange={(event) => {
					onChange(event.target.value as T);
				}}
			>
				{options.map(([option, text]) => (
					<MenuItem key={option} value={option}>
						{text}
					</MenuItem>
				))}
			</Select>
		</FormRow>
	);
}

// A finite number from a form field, or undefined.
function parseNumber(value: string) {
	const number = Number(value);
	return value.trim() !== "" && Number.isFinite(number) ? number : undefined;
}

export function AlarmEdit() {
	const { t } = useTranslation();
	const item = useItem("alarms");
	const id = useId();
	const alarm: AlarmConfig | undefined = item.existing;
	const [name, setName] = useState(alarm?.name ?? "");
	const [type, setType] = useState(alarm?.type ?? AlarmType.ValueUpperLimit);
	const [limit, setLimit] = useState(alarm ? String(alarm.limit) : "");
	// Empty when every trigger sends a notification.
	const [minInterval, setMinInterval] = useState(
		String(alarm?.minInterval ?? "")
	);
	const [error, setError] = useState("");
	return (
		<ItemForm
			item={item}
			error={error}
			onSubmit={() => {
				const value = parseNumber(limit);
				const interval = parseNumber(minInterval);
				if (!name.trim()) {
					setError(t("common.nameRequired"));
				} else if (value === undefined) {
					setError(t("alarms.limitInvalid"));
				} else if (minInterval.trim() && (interval ?? -1) < 0) {
					setError(t("alarms.minIntervalInvalid"));
				} else {
					item.save({
						name: name.trim(),
						type,
						limit: value,
						...(interval !== undefined && { minInterval: interval })
					});
				}
			}}
		>
			<TextRow
				id={`${id}-name`}
				label={t("common.name")}
				value={name}
				onChange={setName}
			/>
			<SelectRow
				id={`${id}-type`}
				label={t("common.type")}
				value={type}
				options={Object.values(AlarmType).map((value) => [
					value,
					t(alarmTypeLabels[value])
				])}
				onChange={setType}
			/>
			<TextRow
				id={`${id}-limit`}
				label={
					type === AlarmType.Stale
						? t("alarms.limitMs")
						: t("alarms.limit")
				}
				type="number"
				value={limit}
				onChange={setLimit}
			/>
			<TextRow
				id={`${id}-min-interval`}
				label={t("alarms.minInterval")}
				type="number"
				placeholder={t("alarms.always")}
				value={minInterval}
				onChange={setMinInterval}
			/>
		</ItemForm>
	);
}

// The syntax error of the script, or "" if it can be run. The script is only
// parsed, not run.
function scriptError(script: string) {
	try {
		new Function(script); // eslint-disable-line
		return "";
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
}

// Functions the server gives to action scripts as `this`. Translation keys of
// the call and its description.
const scriptFunctions = [
	"actions.hint.getValue",
	"actions.hint.controlValue",
	"actions.hint.sendPushNotification",
	"actions.hint.setDisabled"
] as const;

function ScriptHint({ id }: { id: string }) {
	const { t } = useTranslation();
	return (
		<div id={id} className="hint grid-sub-item">
			<p>{t("actions.hint.intro")}</p>
			<ul>
				{scriptFunctions.map((key) => (
					<li key={key}>
						<code>{t(`${key}.call`)}</code>{" "}
						{t(`${key}.description`)}
					</li>
				))}
			</ul>
			<p>
				{t("actions.hint.example")}{" "}
				<code>{t("actions.hint.exampleCode")}</code>
			</p>
		</div>
	);
}

export function ActionEdit() {
	const { t } = useTranslation();
	const item = useItem("actions");
	const id = useId();
	const action: ActionConfig | undefined = item.existing;
	const [name, setName] = useState(action?.name ?? "");
	const [trigger, setTrigger] = useState(
		action?.trigger ?? ActionTrigger.OnChange
	);
	const [script, setScript] = useState(action?.script ?? "");
	const [error, setError] = useState("");
	return (
		<ItemForm
			item={item}
			error={error}
			onSubmit={() => {
				if (!name.trim()) {
					setError(t("common.nameRequired"));
				} else if (!script.trim()) {
					setError(t("actions.scriptRequired"));
				} else if (scriptError(script)) {
					setError(
						t("actions.scriptInvalid", {
							error: scriptError(script)
						})
					);
				} else {
					item.save({ name: name.trim(), trigger, script });
				}
			}}
		>
			<TextRow
				id={`${id}-name`}
				label={t("common.name")}
				value={name}
				onChange={setName}
			/>
			<SelectRow
				id={`${id}-trigger`}
				label={t("actions.trigger")}
				value={trigger}
				options={Object.values(ActionTrigger).map((value) => [
					value,
					t(triggerLabels[value])
				])}
				onChange={setTrigger}
			/>
			<FormRow id={`${id}-script`} label={t("actions.script")}>
				<textarea
					id={`${id}-script`}
					rows={10}
					aria-describedby={`${id}-script-hint`}
					value={script}
					onChange={(event) => {
						setScript(event.target.value);
					}}
				/>
				<ScriptHint id={`${id}-script-hint`} />
			</FormRow>
		</ItemForm>
	);
}

// The scheduled value as form text.
function valueText(value: ValueType | undefined, type: MeasurementType) {
	if (value === undefined) {
		return type === MeasurementType.Boolean ? "true" : "";
	}
	return String(value);
}

export function ScheduleEdit() {
	const { t } = useTranslation();
	const item = useItem("schedules");
	const id = useId();
	const schedule: ScheduleConfig | undefined = item.existing;
	const measurementType = item.measurement.type;
	const cron =
		schedule?.type === ScheduleType.Cron
			? (schedule.options as CronScheduleOptions)
			: undefined;
	const suncalc =
		schedule?.type === ScheduleType.Suncalc
			? (schedule.options as SuncalcScheduleOptions)
			: undefined;
	const [name, setName] = useState(schedule?.name ?? "");
	const [type, setType] = useState(schedule?.type ?? ScheduleType.Cron);
	const [expression, setExpression] = useState(cron?.expression ?? "");
	const [property, setProperty] = useState(suncalc?.property ?? "sunset");
	const [lat, setLat] = useState(suncalc ? String(suncalc.lat) : "");
	const [lng, setLng] = useState(suncalc ? String(suncalc.lng) : "");
	const [value, setValue] = useState(
		valueText(schedule?.value, measurementType)
	);
	const [error, setError] = useState("");
	const submit = () => {
		if (!name.trim()) {
			setError(t("common.nameRequired"));
			return;
		}
		let options: CronScheduleOptions | SuncalcScheduleOptions;
		if (type === ScheduleType.Cron) {
			if (!expression.trim()) {
				setError(t("schedules.expressionRequired"));
				return;
			}
			options = { expression: expression.trim() };
		} else {
			const latitude = parseNumber(lat);
			const longitude = parseNumber(lng);
			if (latitude === undefined || longitude === undefined) {
				setError(t("schedules.locationInvalid"));
				return;
			}
			options = { lat: latitude, lng: longitude, property };
		}
		let scheduled: ValueType = value;
		if (measurementType === MeasurementType.Boolean) {
			scheduled = value === "true";
		} else if (measurementType !== MeasurementType.String) {
			const number = parseNumber(value);
			if (number === undefined) {
				setError(t("schedules.valueInvalid"));
				return;
			}
			scheduled = number;
		}
		item.save({ name: name.trim(), type, options, value: scheduled });
	};
	return (
		<ItemForm item={item} error={error} onSubmit={submit}>
			<TextRow
				id={`${id}-name`}
				label={t("common.name")}
				value={name}
				onChange={setName}
			/>
			<SelectRow
				id={`${id}-type`}
				label={t("common.type")}
				value={type}
				options={Object.values(ScheduleType).map((value) => [
					value,
					t(scheduleTypeLabels[value])
				])}
				onChange={setType}
			/>
			{type === ScheduleType.Cron ? (
				<TextRow
					id={`${id}-expression`}
					label={t("schedules.expression")}
					value={expression}
					onChange={setExpression}
				/>
			) : (
				<>
					<SelectRow
						id={`${id}-property`}
						label={t("schedules.time")}
						value={property}
						options={sunTimes.map((time) => [time, time])}
						onChange={setProperty}
					/>
					<TextRow
						id={`${id}-lat`}
						label={t("schedules.latitude")}
						type="number"
						value={lat}
						onChange={setLat}
					/>
					<TextRow
						id={`${id}-lng`}
						label={t("schedules.longitude")}
						type="number"
						value={lng}
						onChange={setLng}
					/>
				</>
			)}
			{measurementType === MeasurementType.Boolean ? (
				<SelectRow
					id={`${id}-value`}
					label={t("common.value")}
					value={value}
					options={[
						["true", t("common.on")],
						["false", t("common.off")]
					]}
					onChange={setValue}
				/>
			) : (
				<TextRow
					id={`${id}-value`}
					label={t("common.value")}
					type={
						measurementType === MeasurementType.String
							? "text"
							: "number"
					}
					value={value}
					onChange={setValue}
				/>
			)}
		</ItemForm>
	);
}

export function MeasurementItemDelete({ kind }: { kind: ItemKind }) {
	const { t } = useTranslation();
	const item = useItem(kind);
	const texts = kinds[kind];
	return (
		<DeleteConfirmation
			title={t(texts.deleteTitle)}
			backPath={item.itemPath}
			donePath={item.editPath}
			unavailable={t(texts.notFound)}
			onDelete={item.isNew ? undefined : item.remove}
		>
			{item.existing && !item.isNew && (
				<p>{t(texts.question, { name: item.existing.name })}</p>
			)}
		</DeleteConfirmation>
	);
}
