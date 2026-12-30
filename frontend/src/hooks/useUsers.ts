import { useEffect, useState } from "react";
import UsersApi from "../api/UsersApi";
import type { User } from "../../../shared/model";

// All users for user management. They are undefined while loading.
export default function useUsers() {
	const [users, setUsers] = useState<User[]>();
	const [error, setError] = useState(false);

	useEffect(() => {
		UsersApi.getUsers()
			.then(setUsers)
			.catch((e: unknown) => {
				console.log(e);
				setError(true);
			});
	}, []);

	return { users, error };
}
