import type {
	ConfigErrorBody,
	IntegrationDeviceTypes,
	ParametersInfo,
	SaveAssetsConfigRequest,
	SystemState
} from "../../../../../../shared/api.ts";
import { Router, type Request, type Response } from "express";
import type ServiceLocator from "../../../ServiceLocator.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_CONFLICT,
	HTTP_INTERNAL_SERVER_ERROR,
	HTTP_NOT_FOUND,
	HTTP_NO_CONTENT
} from "../../../../constants/Http.ts";
import logger from "../../../../util/log/logger.ts";
import {
	IntegrationType,
	isIntegrationType
} from "../../../../../../shared/constants.ts";
import IntegrationService from "../../../integration/IntegrationService.ts";
import ConfigChangedError from "../../../asset/ConfigChangedError.ts";
import ConfigError from "../../../asset/ConfigError.ts";
import type {
	DeviceConfig,
	AssetConfig
} from "../../../../../../shared/config.ts";

interface AssetsConfigRequest extends Request {
	// The values are checked before use.
	body: Partial<Record<keyof SaveAssetsConfigRequest, unknown>> | undefined;
}

export default function (services: ServiceLocator) {
	const router = Router();
	const systemService = services.getSystemService();

	router.get("/system", async (req: Request, res: Response) => {
		try {
			const integrationService = services.getIntegrationService();
			const disk = await systemService.getDisk();
			const uptime = systemService.getUptime();
			res.send({
				disk,
				uptime,
				integrations: integrationService.getEnabledIntegrations(),
				services: services.getNames()
			} satisfies SystemState);
		} catch (e) {
			logger.error(e, "Failed to get system info.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	router.get("/system/service", (req: Request, res: Response) => {
		const name = req.query.name;

		if (typeof name !== "string" || name === "") {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		if (!services.getNames().includes(name)) {
			res.sendStatus(HTTP_NOT_FOUND);
			return;
		}

		try {
			res.send({
				name,
				parameters: services.get(name).getParameters()
			} satisfies ParametersInfo);
		} catch (e) {
			logger.error(e, "Failed to get service info.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	router.get("/system/integration", (req: Request, res: Response) => {
		const name = req.query.name;

		if (typeof name !== "string" || name === "") {
			res.sendStatus(HTTP_BAD_REQUEST);
			return;
		}

		const integrationService = services.getIntegrationService();

		if (!integrationService.getEnabledIntegrations().includes(name)) {
			res.sendStatus(HTTP_NOT_FOUND);
			return;
		}

		try {
			res.send({
				name,
				parameters: integrationService.getIntegrationParameters(name)
			} satisfies ParametersInfo);
		} catch (e) {
			logger.error(e, "Failed to get integration info.");
			res.sendStatus(HTTP_INTERNAL_SERVER_ERROR);
		}
	});

	// Device types and their possible measurements for each integration.
	router.get("/system/device-types", (req: Request, res: Response) => {
		const integration = req.query.integration;

		if (integration !== undefined && !isIntegrationType(integration)) {
			res.sendStatus(HTTP_NOT_FOUND);
			return;
		}

		const integrations =
			integration === undefined
				? Object.values(IntegrationType)
				: [integration];

		res.send(
			integrations.map((name) => ({
				integration: name,
				deviceTypes: IntegrationService.getDeviceTypes(name)
			})) satisfies IntegrationDeviceTypes[]
		);
	});

	// Saves devices and assets together, so that their references to each
	// other are validated at once. Koti restarts to take them into use.
	router.put(
		"/system/assets-config",
		(req: AssetsConfigRequest, res: Response) => {
			const devices = req.body?.devices;
			const assets = req.body?.assets;

			if (!Array.isArray(devices) || !Array.isArray(assets)) {
				res.sendStatus(HTTP_BAD_REQUEST);
				return;
			}

			if (services.restartRequested) {
				res.sendStatus(HTTP_CONFLICT);
				return;
			}

			try {
				services
					.getAssetService()
					.saveConfig(
						devices as DeviceConfig[],
						assets as AssetConfig[],
						req.body?.version
					);
			} catch (e) {
				logger.warn(e, "Rejected devices and assets.");
				res.status(
					e instanceof ConfigChangedError
						? HTTP_CONFLICT
						: HTTP_BAD_REQUEST
				).send({
					message: e instanceof Error ? e.message : String(e),
					...(e instanceof ConfigError && {
						code: e.code,
						values: e.values
					})
				} satisfies ConfigErrorBody);
				return;
			}

			res.sendStatus(HTTP_NO_CONTENT);
		}
	);

	return router;
}
