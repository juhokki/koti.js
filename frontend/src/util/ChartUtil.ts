import {
	Chart,
	LinearScale,
	LineElement,
	PointElement,
	TimeScale,
	Tooltip
} from "chart.js";
import "chartjs-adapter-luxon";
import CssUtil from "./CssUtil";

Chart.register(TimeScale, LinearScale, PointElement, LineElement, Tooltip);

// Applies the colors and the font of the UI to all charts.
export function applyChartDefaults() {
	Chart.defaults.color = CssUtil.getVar("--font-color");
	Chart.defaults.borderColor = CssUtil.getVar("--background-color");
	Chart.defaults.backgroundColor = CssUtil.getVar("--highlight-color");
	Chart.defaults.font.family = CssUtil.getVar("--font-family");
}
