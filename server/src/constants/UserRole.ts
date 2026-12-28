const UserRole = {
	// Only for sending values, e.g. ruuvi-sensor. Cannot log in to the UI.
	Api: "api",
	// Everything except the system UI and its API.
	User: "user",
	Admin: "admin"
} as const;

type UserRole = (typeof UserRole)[keyof typeof UserRole];

export default UserRole;
