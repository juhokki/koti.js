import { Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useDevice from "../../hooks/useDevice";
import ManagementHeader from "../common/ManagementHeader";

export default function DeviceLayout() {
	const { t } = useTranslation();
	const { device, loading, mainBackPath } = useDevice();
	if (loading) {
		return (
			<div className="loader-container">
				<div className="loader" />
			</div>
		);
	}
	if (!device) {
		return (
			<section>
				<ManagementHeader
					title={t("devices.device")}
					backPath={mainBackPath}
				/>
				<section className="content centered">
					{t("devices.notFound")}
				</section>
			</section>
		);
	}
	return <Outlet context={device} />;
}
