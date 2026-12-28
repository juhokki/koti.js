import { useContext } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { UserContext } from "../../context/UserContext";
import { UserRole } from "../../../../shared/constants";

// Shows its routes only to admins, others are taken to the home screen.
export default function RequireAdmin() {
	const { user } = useContext(UserContext);

	if (!user) {
		return (
			<div className="loader-container">
				<div className="loader" />
			</div>
		);
	}

	return user.role === UserRole.Admin ? (
		<Outlet />
	) : (
		<Navigate to="/" replace />
	);
}
