const IntegrationType = {
	MatterIntegration: "MatterIntegration",
	ShellyIntegration: "ShellyIntegration",
	ToshibaAcIntegration: "ToshibaAcIntegration",
	RestApiIntegration: "RestApiIntegration",
	ElectricityPriceIntegration: "ElectricityPriceIntegration",
	OpenWeatherIntegration: "OpenWeatherIntegration",
	LibreLinkUpIntegration: "LibreLinkUpIntegration"
} as const;

type IntegrationType = (typeof IntegrationType)[keyof typeof IntegrationType];

export default IntegrationType;

export function isIntegrationType(value: unknown): value is IntegrationType {
	return Object.values<unknown>(IntegrationType).includes(value);
}
