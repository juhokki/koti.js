import { useNavigate } from "react-router-dom";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { Device } from "../../../../../shared/model";

interface AlarmsRowProps {
	device: Device;
}

export default function AlarmsRow(props: AlarmsRowProps) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(props.device.id);
	const openAlarms = () => {
		Promise.resolve(navigate(`${devicePath}/alarms${search}`)).catch(
			console.log
		);
	};

	return (
		<tr>
			<th>
				<div>
					<NotificationsIcon />
					<span>Hälytykset</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openAlarms}>
					Avaa
				</button>
			</td>
		</tr>
	);
}
