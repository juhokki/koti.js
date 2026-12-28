import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import { Device } from "../../../../../shared/model";

interface HistoryRowProps {
	device: Device;
}

export default function HistoryRow(props: HistoryRowProps) {
	const { t } = useTranslation();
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
					<span>{t("devices.history")}</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openHistory}>
					{t("common.open")}
				</button>
			</td>
		</tr>
	);
}
