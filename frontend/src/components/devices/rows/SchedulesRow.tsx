import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import ScheduleIcon from "@mui/icons-material/Schedule";
import { Device } from "../../../../../shared/model";

interface SchedulesRowProps {
	device: Device;
}

export default function SchedulesRow(props: SchedulesRowProps) {
	const { t } = useTranslation();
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
					<span>{t("schedules.title")}</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openSchedules}>
					{t("common.open")}
				</button>
			</td>
		</tr>
	);
}
