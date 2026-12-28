import { useOutletContext } from "react-router-dom";
import { Device } from "../../../../shared/model";
import useDeviceNavigation from "../../hooks/useDeviceNavigation";
import ManagementHeader from "../common/ManagementHeader";
import DeviceCard from "./DeviceCard";

export default function DeviceView() {
	const device = useOutletContext<Device | undefined>();
	const { mainBackPath } = useDeviceNavigation(device?.id ?? "");
	if (!device) {
		return null;
	}
	return (
		<section>
			<ManagementHeader
				icon={device.icon}
				title={device.name}
				backPath={mainBackPath}
			/>
			<section className="content">
				<div className="grid">
					<DeviceCard device={device} />
				</div>
			</section>
		</section>
	);
}
