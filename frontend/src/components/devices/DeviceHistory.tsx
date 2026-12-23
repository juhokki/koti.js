import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Icon from "@mui/material/Icon";
import IconAction from "../common/IconAction";
import useDevice from "../../hooks/useDevice";
import ValuesApi from "../../api/ValuesApi";
import DeviceChart from "./DeviceChart";
import { DeviceChartData } from "../../interface/DeviceChartData";
import { getEndOfWeek, getStartOfWeek, shortDate } from "../../util/TimeUtil";
import { Measurement } from "../../interface/Asset";

export default function DeviceHistory() {
	const navigate = useNavigate();
	const location = useLocation();
	const { device, devicePath, deviceId, returnPath } = useDevice();

	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [data, setData] = useState<DeviceChartData[]>([]);
	const [date, setDate] = useState(new Date());
	const [startDate, setStartDate] = useState(getStartOfWeek(date));
	const [endDate, setEndDate] = useState(getEndOfWeek(date));

	useEffect(() => {
		if (deviceId) {
			setLoading(true);
			setError(false);

			ValuesApi.getDeviceValues(
				deviceId,
				startDate.getTime(),
				endDate.getTime()
			)
				.then((values) => {
					const measurementValues: Record<string, DeviceChartData> =
						{};

					values.forEach((value) => {
						const deviceChartData =
							measurementValues[value.measurementId];
						const point = {
							x: new Date(value.time),
							y: value.value
						};

						if (!deviceChartData) {
							measurementValues[value.measurementId] = {
								measurementId: value.measurementId,
								data: {
									datasets: [
										{
											data: [point]
										}
									]
								}
							};
						} else {
							deviceChartData.data.datasets[0].data.push(point);
						}
					});

					setLoading(false);
					setData(Object.values(measurementValues));
				})
				.catch((e: unknown) => {
					setLoading(false);
					setError(true);
					console.log("Failed to fetch values.", e);
				});
		} else {
			setLoading(false);
			setError(true);
		}
	}, [deviceId, startDate, endDate]);

	const goBack = () => {
		Promise.resolve(
			navigate(returnPath ?? `${devicePath}${location.search}`)
		).catch(console.log);
	};
	const getMeasurement = (measurementId: string): Measurement => {
		if (device) {
			const measurement = device.measurements.find(
				(m) => m.id === measurementId
			);

			if (!measurement) {
				throw new Error("Missing measurement");
			}

			return measurement;
		} else {
			throw new Error("Missing device");
		}
	};
	const changeWeek = (change: number) => {
		const newDate = new Date(date.getTime());
		newDate.setDate(newDate.getDate() + change * 7);

		setDate(newDate);
		updateStartAndEndDate(newDate);
	};
	const updateStartAndEndDate = (date: Date) => {
		setStartDate(getStartOfWeek(date));
		setEndDate(getEndOfWeek(date));
	};

	if (!device) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction label="Takaisin" onClick={goBack}>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<Icon>{device.icon}</Icon>
						<span>{device.name}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction
							label="Edellinen viikko"
							onClick={() => {
								changeWeek(-1);
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						{shortDate(startDate)} - {shortDate(endDate)}
					</div>
					<div className="right">
						<IconAction
							label="Seuraava viikko"
							onClick={() => {
								changeWeek(1);
							}}
						>
							<ChevronRightIcon />
						</IconAction>
					</div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					{loading && (
						<div className="loader-container">
							<div className="loader"></div>
						</div>
					)}
					{!loading && error && (
						<div className="grid-item full-width">
							<div className="centered">
								Tietojen hakeminen ei onnistunut.
							</div>
						</div>
					)}
					{!loading && !error && data.length === 0 && (
						<div className="grid-item full-width">
							<div className="centered">
								Arvoja ei löytynyt haetulla aikavälillä.
							</div>
						</div>
					)}
					{!loading &&
						!error &&
						data.map((measurementData) => (
							<div
								className="grid-item full-width"
								key={measurementData.measurementId}
							>
								<h3 className="centered">
									<Icon>
										{
											getMeasurement(
												measurementData.measurementId
											).icon
										}
									</Icon>
									<span>
										{
											getMeasurement(
												measurementData.measurementId
											).name
										}
									</span>
								</h3>
								<section>
									<DeviceChart
										measurement={getMeasurement(
											measurementData.measurementId
										)}
										data={measurementData.data}
									/>
								</section>
							</div>
						))}
				</div>
			</section>
		</section>
	);
}
