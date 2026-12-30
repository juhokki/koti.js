import { useTranslation } from "react-i18next";
import { useContext, useState, useEffect } from "react";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import ValuesApi from "../../api/ValuesApi";
import { ValuesContext } from "../../context/ValuesContext";
import ValueUtil from "../../util/ValueUtil";
import {
	DeviceOnlineStatus,
	MeasurementType
} from "../../../../shared/constants";
import {
	Device,
	Measurement,
	Value,
	ValueType
} from "../../../../shared/model";

interface ValueViewProps {
	device: Device;
	measurement: Measurement;
}

export default function ValueView(props: ValueViewProps) {
	const { t } = useTranslation();
	const device = props.device;
	const measurement = props.measurement;
	const type = measurement.type;
	const context = useContext(ValuesContext);
	const key = ValueUtil.createValueKey(measurement.deviceId, measurement.id);
	const [value, setValue] = useState(context.values.get(key));
	const [loading, setLoading] = useState(false);
	const [failed, setFailed] = useState(false);
	const [disabled, setDisabled] = useState(
		measurement.disabled ||
			device.onlineStatus === DeviceOnlineStatus.OFFLINE
	);

	useEffect(() => {
		const listener = (value: Value) => {
			setValue(value);
		};

		context.values.on(key, listener);

		return () => {
			context.values.off(key, listener);
		};
	});

	useEffect(() => {
		setDisabled(
			measurement.disabled ||
				device.onlineStatus === DeviceOnlineStatus.OFFLINE
		);
	}, [measurement.disabled, device.onlineStatus]);

	const changeValue = async (newValue: ValueType) => {
		setLoading(true);
		setFailed(false);

		try {
			await ValuesApi.control(
				measurement.deviceId,
				measurement.id,
				newValue
			);
			setValue({
				deviceId: measurement.deviceId,
				measurementId: measurement.id,
				value: newValue,
				time: Date.now()
			} satisfies Value);
		} catch (e) {
			// Back to the value from the server.
			setValue(context.values.get(key));
			setFailed(true);
			console.log("Failed to control value.", e);
		} finally {
			setLoading(false);
		}
	};

	const failure = failed && (
		<div className="danger-text" role="alert">
			{t("devices.controlFailed")}
		</div>
	);

	if (loading) {
		return (
			<div className="loader-container inline">
				<div className="loader"></div>
			</div>
		);
	}

	if (!value || value.value === null) {
		return <span>{t("devices.noValue")}</span>;
	}

	if (measurement.controllable) {
		if (type === MeasurementType.Number) {
			const hasSteps = measurement.steps !== undefined;
			const stepValues = measurement.steps ?? [];
			const hasStepValues = stepValues.length > 0;
			const min = hasSteps
				? hasStepValues
					? Math.min(...stepValues)
					: undefined
				: measurement.min;
			const max = hasSteps
				? hasStepValues
					? Math.max(...stepValues)
					: undefined
				: measurement.max;
			return (
				<>
					<Slider
						key={key}
						disabled={disabled || (hasSteps && !hasStepValues)}
						min={min}
						max={max}
						step={hasSteps ? null : undefined}
						marks={
							hasSteps
								? stepValues.map((stepValue) => ({
										value: stepValue,
										label: String(stepValue)
									}))
								: false
						}
						value={value.value as number}
						onChange={(
							event: Event,
							newValue: number | number[],
							activeThumb: number
						) => {
							setValue({
								deviceId: measurement.deviceId,
								measurementId: measurement.id,
								value: newValue as number,
								time: Date.now()
							} satisfies Value);
						}}
						onChangeCommitted={(
							event: React.SyntheticEvent | Event,
							newValue: number | number[]
						) => {
							changeValue(newValue as number).catch(
								(e: unknown) => {
									console.log(e);
								}
							);
						}}
						aria-label={t("devices.valueSlider")}
					/>
					{failure}
				</>
			);
		} else if (type === MeasurementType.Boolean) {
			return (
				<>
					<Switch
						key={key}
						disabled={disabled}
						checked={value.value as boolean}
						onChange={(
							event: React.ChangeEvent<HTMLInputElement>
						) => {
							changeValue(event.target.checked).catch(
								(e: unknown) => {
									console.log(e);
								}
							);
						}}
					/>
					{failure}
				</>
			);
		}
	} else {
		if (
			type === MeasurementType.Number ||
			type === MeasurementType.Counter
		) {
			return (
				<span>
					{value.value} {measurement.unit}
				</span>
			);
		} else if (type === MeasurementType.Boolean) {
			return (
				<span>{value.value ? t("common.on") : t("common.off")}</span>
			);
		} else {
			return <span>{value.value}</span>;
		}
	}

	return <span>{t("devices.unsupportedValue")}</span>;
}
