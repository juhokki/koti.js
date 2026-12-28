import { useNavigate } from "react-router-dom";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import { Device } from "../../../../../shared/model";

interface AssetsRowProps {
	device: Device;
}

export default function AssetsRow(props: AssetsRowProps) {
	const navigate = useNavigate();
	const { devicePath, search } = useDeviceNavigation(props.device.id);
	const openAssets = () => {
		Promise.resolve(navigate(`${devicePath}/assets${search}`)).catch(
			console.log
		);
	};

	return (
		<tr>
			<th>
				<div>
					<AccountTreeIcon />
					<span>Kohteet</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openAssets}>
					Avaa
				</button>
			</td>
		</tr>
	);
}
