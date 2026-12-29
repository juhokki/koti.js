import { useContext } from "react";
import { UserContext } from "../context/UserContext";
import { UserRole } from "../../../shared/constants";

export default function useDeviceNavigation(deviceId: string) {
	const { user } = useContext(UserContext);

	return {
		devicePath: `/devices/${encodeURIComponent(deviceId)}`,
		// Where to go from the device when there is no previous screen.
		listPath: user?.role === UserRole.Admin ? "/system/devices" : "/assets"
	};
}
