import ServiceLocator from "../src/service/ServiceLocator.ts";
import type IntegrationConfig from "../src/service/integration/IntegrationConfig.ts";
import ToshibaAcIntegration from "../src/service/integration/toshiba/ToshibaAcIntegration.ts";
import type ToshibaAcIntegrationSettings from "../src/service/integration/toshiba/ToshibaAcIntegrationConfig.ts";
import { readConfigFile } from "../src/util/FileUtil.ts";

try {
	const config = readConfigFile<IntegrationConfig[]>(
		"../conf/integrations.json"
	);
	const toshibaAcConfig = config.find(
		(c) => c.name === ToshibaAcIntegration.name
	);

	if (!toshibaAcConfig) {
		throw new Error("Config not found");
	}

	const integration = new ToshibaAcIntegration(
		new ServiceLocator(),
		toshibaAcConfig as ToshibaAcIntegrationSettings
	);

	await integration.login();

	const devices = await integration.getDevices();
	const foundDevice = devices[0];

	if (!foundDevice) {
		throw new Error("Device not found");
	}

	const response = await integration.getDeviceState(foundDevice);

	console.log("ToshibaAC device state", response);
} catch (e) {
	console.log("ToshibaAC fetch device state failed.", e);
}
