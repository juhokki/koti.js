import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useDeviceNavigation from "../../../hooks/useDeviceNavigation";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import { Device } from "../../../../../shared/model";

interface AssetsRowProps {
	device: Device;
}

export default function AssetsRow(props: AssetsRowProps) {
	const { t } = useTranslation();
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
					<span>{t("assets.title")}</span>
				</div>
			</th>
			<td>
				<button style={{ margin: 0 }} onClick={openAssets}>
					{t("common.open")}
				</button>
			</td>
		</tr>
	);
}
