export default class UserNotFoundError extends Error {
	constructor(username: string) {
		super(`User ${username} does not exist.`);
	}
}
