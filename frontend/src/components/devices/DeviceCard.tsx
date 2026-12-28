import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "@mui/material/Icon";
import MeasurementRow from "./rows/MeasurementRow";
import DeviceLastUpdatedRow from "./rows/DeviceLastUpdatedRow";
import ActionsRow from "./rows/ActionsRow";
import HistoryRow from "./rows/HistoryRow";
import AlarmsRow from "./rows/AlarmsRow";
import SchedulesRow from "./rows/SchedulesRow";
import AssetsRow from "./rows/AssetsRow";
import { getDeviceAssets } from "./DeviceAssets";
import { AssetsContext } from "../../context/AssetsContext";
import { DeviceOnlineStatus } from "../../../../shared/constants";
import { Device, Measurement } from "../../../../shared/model";
import useDeviceNavigation from "../../hooks/useDeviceNavigation";

interface DeviceCardProps {
	device: Device;
	displayName?: string;
	measurements?: Measurement[];
}

export default function DeviceCard(props: DeviceCardProps) {
	const navigate = useNavigate();
	const { assets } = useContext(AssetsContext);
	const device = props.device;
	const { devicePath, search } = useDeviceNavigation(device.id);
	const displayName = props.displayName ?? device.name;
	const offline = device.onlineStatus === DeviceOnlineStatus.OFFLINE;
	const measurements = props.measurements ?? device.measurements;
	const viewDevice = { ...device, measurements };
	const openMeasurementHistory = () => {
		Promise.resolve(navigate(`${devicePath}/history${search}`)).catch(
			console.log
		);
	};

	const hasActions = !!measurements.find(
		(measurement) => measurement.actions.length > 0
	);
	const hasAlarms = !!measurements.find(
		(measurement) => measurement.alarms.length > 0
	);
	const hasSchedules = !!measurements.find(
		(measurement) => measurement.schedules.length > 0
	);

	const hasAssets = getDeviceAssets(assets, device.id).length > 0;

	return (
		<div className="grid-item">
			<h3
				onClick={openMeasurementHistory}
				className={`centered underline ${offline ? "danger" : "clickable"}`}
			>
				<Icon>{device.icon}</Icon>
				<span>{displayName}</span>
			</h3>
			<table className="margin-top">
				<tbody>
					{measurements.map((measurement) => (
						<MeasurementRow
							device={device}
							measurement={measurement}
							key={measurement.id}
						/>
					))}
					<DeviceLastUpdatedRow device={viewDevice} />
					{hasAssets && <AssetsRow device={viewDevice} />}
					<HistoryRow device={viewDevice} />
					{hasActions && <ActionsRow device={viewDevice} />}
					{hasAlarms && <AlarmsRow device={viewDevice} />}
					{hasSchedules && <SchedulesRow device={viewDevice} />}
				</tbody>
			</table>
		</div>
	);
}
