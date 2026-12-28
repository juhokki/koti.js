import { useNavigate } from "react-router-dom";
import Icon from "@mui/material/Icon";
import Value from "../ValueView";
import { Device, Measurement } from "../../../../../shared/model";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";

interface MeasurementRowProps {
	device: Device;
	measurement: Measurement;
	deviceName?: string;
	hideIcon?: boolean;
	// Shows the name as a link to the device page.
	linkToDevice?: boolean;
}

function DeviceLink({ deviceId, name }: { deviceId: string; name: string }) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(deviceId);
	const open = () => {
		Promise.resolve(navigate(`${devicePath}${search}`)).catch(console.log);
	};
	return (
		<span
			className="clickable"
			role="link"
			tabIndex={0}
			onClick={open}
			onKeyDown={(event) => {
				if (event.key === "Enter") {
					open();
				}
			}}
		>
			{name}
		</span>
	);
}

export default function MeasurementRow(props: MeasurementRowProps) {
	const device = props.device;
	const measurement = props.measurement;
	const name = props.deviceName ?? measurement.name;

	return (
		<tr>
			<th>
				<div>
					{!props.hideIcon && <Icon>{measurement.icon}</Icon>}
					{props.linkToDevice ? (
						<DeviceLink deviceId={device.id} name={name} />
					) : (
						<span>{name}</span>
					)}
				</div>
			</th>
			<td>
				<Value device={device} measurement={measurement} />
			</td>
		</tr>
	);
}
