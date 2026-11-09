import { useLocation } from "react-router-dom";

export default function useDeviceNavigation(deviceId: string) {
	const location = useLocation();
	const params = new URLSearchParams(location.search);
	const isAssetPath = (path: string) =>
		path === "/assets" ||
		path.startsWith("/assets/") ||
		path.startsWith("/system/assets/");
	if (isAssetPath(location.pathname)) {
		params.set("returnTo", location.pathname);
		params.delete("from");
	}
	const returnTo = params.get("returnTo");
	const returnPath = returnTo && isAssetPath(returnTo) ? returnTo : undefined;
	return {
		devicePath: `/devices/${encodeURIComponent(deviceId)}`,
		search: params.size > 0 ? `?${params.toString()}` : "",
		returnPath,
		mainBackPath:
			returnPath ??
			(params.get("from") === "alarms" ? "/alarms" : "/system/devices")
	};
}
