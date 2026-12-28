import { useNavigate } from "react-router-dom";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import { Device } from "../../../../../shared/model";

interface HistoryRowProps {
	device: Device;
}

export default function HistoryRow(props: HistoryRowProps) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(props.device.id);
	const openHistory = () => {
		Promise.resolve(navigate(`${devicePath}/history${search}`)).catch(
			console.log
		);
	};

	return (
		<tr>
			<th>
				<div>
					<ShowChartIcon />
					<span>Historia</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openHistory}>
					Avaa
				</button>
			</td>
		</tr>
	);
}
