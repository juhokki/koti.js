import { useLocation, useNavigate } from "react-router-dom";

// Returns to the previous screen, or as many screens back as given. The path
// is used when there is no such screen, e.g. when a link was opened directly.
export default function useGoBack() {
	const navigate = useNavigate();
	const { key } = useLocation();

	return (fallbackPath: string, steps = 1) => {
		// The browser router keeps the position in the history of the app here.
		const state = window.history.state as { idx?: number } | null;
		const canGoBack =
			state?.idx === undefined ? key !== "default" : state.idx >= steps;

		Promise.resolve(
			canGoBack
				? navigate(-steps)
				: navigate(fallbackPath, { replace: true })
		).catch(console.log);
	};
}
