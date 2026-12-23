export default interface HttpServiceSettings {
	port: number;
	frontend: string;
	/**
	 * Express "trust proxy" setting, used to find the client address behind
	 * a reverse proxy. Defaults to "loopback".
	 */
	trustProxy?: boolean | number | string | string[];
}
