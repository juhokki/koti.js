import { useContext } from "react";
import { useParams } from "react-router-dom";
import { AssetsContext } from "../context/AssetsContext";
import useDeviceNavigation from "./useDeviceNavigation";

export default function useDevice() {
	const { deviceId } = useParams();
	const { devices, loading } = useContext(AssetsContext);
	const navigation = useDeviceNavigation(deviceId ?? "");
	return {
		...navigation,
		deviceId,
		device: devices.find((device) => device.id === deviceId),
		loading
	};
}
