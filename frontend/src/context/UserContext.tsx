import React, { createContext, useState, useEffect } from "react";
import socket from "../socket";
import * as Messages from "../constants/Messages";
import { setLanguage } from "../i18n";
import { User } from "../../../shared/model";

interface UserContextType {
	user: User | null;
	setUser: (user: User | null) => void;
}

const UserContext = createContext<UserContextType>({} as UserContextType);

const UserContextProvider: React.FC<{ children: React.ReactNode }> = ({
	children
}) => {
	const [user, setUser] = useState<User | null>(null);

	useEffect(() => {
		socket.on(Messages.USER, (user) => {
			setUser(user);
		});

		return () => {
			socket.off(Messages.USER);
		};
	});

	// Logging out keeps the language for the login page.
	const locale = user?.locale;
	useEffect(() => {
		if (locale) {
			setLanguage(locale);
		}
	}, [locale]);

	return (
		<UserContext.Provider value={{ user, setUser }}>
			{children}
		</UserContext.Provider>
	);
};

export { UserContext, UserContextProvider };
