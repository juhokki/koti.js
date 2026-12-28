import React, {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState
} from "react";
import socket from "../socket";
import * as Messages from "../constants/Messages";
import { Asset, Device } from "../../../shared/model";
import { AppContext } from "./AppContext";

interface AssetsContextType {
	assets: Asset[];
	devices: Device[];
	// Identifies the received assets and devices, sent when saving changes to
	// them.
	version?: string;
	loading?: boolean;
	// True while the server restarts to take saved devices and assets into
	// use.
	restarting?: boolean;
	// Call before saving devices and assets. Call the returned function once
	// the server has accepted them: restarting is then true until the assets
	// are received again after the restart.
	expectRestart?: () => () => void;
}

const AssetsContext = createContext<AssetsContextType>({} as AssetsContextType);

const AssetsContextProvider: React.FC<{ children: React.ReactNode }> = ({
	children
}) => {
	const [assets, setAssets] = useState<Asset[]>([]);
	const [devices, setDevices] = useState<Device[]>([]);
	const [version, setVersion] = useState<string>();
	const [assetsReceived, setAssetsReceived] = useState(false);
	const [devicesReceived, setDevicesReceived] = useState(false);
	const { connected } = useContext(AppContext);
	// Disconnections so far, and their count when the assets were received.
	// The server sends the assets when a client connects.
	const disconnects = useRef(0);
	const assetsReceivedAt = useRef(0);
	// Disconnections before the save that restarts the server.
	const [restartAfter, setRestartAfter] = useState<number | null>(null);

	useEffect(() => {
		if (!connected) {
			disconnects.current++;
		}
	}, [connected]);

	useEffect(() => {
		socket.on(Messages.ASSETS, (assets: Asset[], version?: string) => {
			setAssets(assets);
			setVersion(version);
			setAssetsReceived(true);
			assetsReceivedAt.current = disconnects.current;
			setRestartAfter((after) =>
				after !== null && disconnects.current > after ? null : after
			);
		});
		const receiveDevices = (devices: Device[]) => {
			setDevices(devices);
			setDevicesReceived(true);
		};
		socket.on(Messages.DEVICES, receiveDevices);

		return () => {
			socket.off(Messages.ASSETS);
			socket.off(Messages.DEVICES, receiveDevices);
		};
	}, []);

	const expectRestart = useCallback(() => {
		const before = disconnects.current;
		return () => {
			// The server may already be back.
			if (assetsReceivedAt.current <= before) {
				setRestartAfter(before);
			}
		};
	}, []);

	return (
		<AssetsContext.Provider
			value={{
				assets,
				devices,
				version,
				loading: !assetsReceived || !devicesReceived,
				restarting: restartAfter !== null,
				expectRestart
			}}
		>
			{children}
		</AssetsContext.Provider>
	);
};

export { AssetsContext, AssetsContextProvider };
