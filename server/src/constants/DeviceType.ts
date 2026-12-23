// Device types of the integrations. Each integration lists its own device
// types and their measurements, see IntegrationBase.getDeviceTypes.
const DeviceType = {
	RuuviTag: "RuuviTag",
	RuuviAir: "RuuviAir",
	Doorbell: "Doorbell",
	ShellyPlugS: "SHPLG-S",
	ShellyButton2: "SHBTN-2",
	MatterLight: "MatterLight",
	ElectricityPrice: "ElectricityPrice",
	OpenWeather: "OpenWeather",
	ToshibaAc: "ToshibaAc",
	LibreLinkUp: "LibreLinkUp"
} as const;

type DeviceType = (typeof DeviceType)[keyof typeof DeviceType];

export default DeviceType;
