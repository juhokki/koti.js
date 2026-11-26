import type IntegrationConfig from "../IntegrationConfig.ts";

export default interface LibreLinkUpIntegrationConfig extends IntegrationConfig {
	username: string;
	password: string;
	updateInterval: number;
}
