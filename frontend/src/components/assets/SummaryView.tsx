import { useTranslation } from "react-i18next";
import MeasurementRow from "../devices/rows/MeasurementRow";
import { Device, Measurement } from "../../../../shared/model";

interface SummaryDevice {
	device: Device;
	displayName: string;
	measurements: Measurement[];
}

interface SummaryViewProps {
	devices: SummaryDevice[];
}

export default function SummaryView(props: SummaryViewProps) {
	const { t } = useTranslation();
	return (
		<div className="grid-item">
			<table>
				<thead>
					<tr className="underline">
						<th>{t("assets.summaryItem")}</th>
						<th>{t("common.value")}</th>
					</tr>
				</thead>
				<tbody>
					{props.devices.flatMap(
						({ device, displayName, measurements }) =>
							measurements.map((measurement) => (
								<MeasurementRow
									device={device}
									measurement={measurement}
									deviceName={displayName}
									hideIcon={true}
									linkToDevice={true}
									key={`${device.id}-${measurement.id}`}
								/>
							))
					)}
				</tbody>
			</table>
		</div>
	);
}
