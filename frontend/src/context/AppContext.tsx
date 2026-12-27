import React, { createContext, useState, useEffect } from "react";
import socket from "../socket";
import * as Messages from "../constants/Messages";

interface AppContextType {
	connected: boolean;
	// Names of integrations that failed to start.
	failedIntegrations?: string[];
}

const AppContext = createContext<AppContextType>({} as AppContextType);

const AppContextProvider: React.FC<{ children: React.ReactNode }> = ({
	children
}) => {
	const [connected, setConnected] = useState<boolean>(false);
	const [failedIntegrations, setFailedIntegrations] = useState<string[]>([]);

	useEffect(() => {
		socket.on(Messages.CONNECT, () => {
			setConnected(true);
		});

		socket.on(Messages.DISCONNECT, () => {
			setConnected(false);
		});

		socket.on(Messages.FAILED_INTEGRATIONS, (names: string[]) => {
			setFailedIntegrations(names);
		});

		return () => {
			socket.off(Messages.CONNECT);
			socket.off(Messages.DISCONNECT);
			socket.off(Messages.FAILED_INTEGRATIONS);
		};
	});

	return (
		<AppContext.Provider value={{ connected, failedIntegrations }}>
			{children}
		</AppContext.Provider>
	);
};

export { AppContext, AppContextProvider };
