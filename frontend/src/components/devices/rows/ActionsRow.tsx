import { useNavigate } from "react-router-dom";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { Device } from "../../../../../shared/model";

interface ActionsRowProps {
	device: Device;
}

export default function ActionsRow(props: ActionsRowProps) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(props.device.id);
	const openActions = () => {
		Promise.resolve(navigate(`${devicePath}/actions${search}`)).catch(
			console.log
		);
	};

	return (
		<tr>
			<th>
				<div>
					<AutoAwesomeIcon />
					<span>Toiminnot</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openActions}>
					Avaa
				</button>
			</td>
		</tr>
	);
}
