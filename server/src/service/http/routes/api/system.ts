import { Router, type Request, type Response } from "express";
import type ServiceLocator from "../../../ServiceLocator.ts";
import {
	HTTP_BAD_REQUEST,
	HTTP_INTERNAL_SERVER_ERROR,
	HTTP_NOT_FOUND
} from "../../../../constants/Http.ts";
import logger from "../../../../util/logger.ts";
import IntegrationType, {
	isIntegrationType
} from "../../../../constants/IntegrationType.ts";
import IntegrationService from "../../../integration/IntegrationService.ts";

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
			});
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
			res.send({ name, parameters: services.get(name).getParameters() });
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
			});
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
			}))
		);
	});

	return router;
}
