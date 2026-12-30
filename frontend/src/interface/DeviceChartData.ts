import { ValueType } from "../../../shared/model";

export interface DeviceChartData {
	measurementId: string;
	data: DeviceChartDataObject;
}

export interface DeviceChartDataObject {
	datasets: [DeviceChartDataSet];
}

export interface DeviceChartDataSet {
	data: DeviceChartDataPoint[];
}

export interface DeviceChartDataPoint {
	x: Date;
	// Null is a gap in the chart.
	y: ValueType | null;
}
