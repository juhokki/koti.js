import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { Device } from "../../../../../shared/model";

interface ActionsRowProps {
	device: Device;
}

export default function ActionsRow(props: ActionsRowProps) {
	const { t } = useTranslation();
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
					<span>{t("actions.title")}</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openActions}>
					{t("common.open")}
				</button>
			</td>
		</tr>
	);
}
