export default class TooManyLoginsError extends Error {
	constructor(username: string) {
		super(`Too many failed login attempts for user ${username}.`);
	}
}
