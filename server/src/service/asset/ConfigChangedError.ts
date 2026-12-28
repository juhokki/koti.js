// The configuration has changed since the client received it.
export default class ConfigChangedError extends Error {
	constructor() {
		super("Devices or assets have changed.");
	}
}
