import { useNavigate } from "react-router-dom";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Device } from "../../../../../shared/model";

interface SchedulesRowProps {
	device: Device;
}

export default function SchedulesRow(props: SchedulesRowProps) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(props.device.id);
	const openSchedules = () => {
		Promise.resolve(navigate(`${devicePath}/schedules${search}`)).catch(
			console.log
		);
	};

	return (
		<tr>
			<th>
				<div>
					<ScheduleIcon />
					<span>Ajastukset</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openSchedules}>
					Avaa
				</button>
			</td>
		</tr>
	);
}
