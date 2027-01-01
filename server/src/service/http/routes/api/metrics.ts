import { Router, type Request, type Response } from "express";
import type { MetricsState } from "../../../../../../shared/api.ts";
import type ServiceLocator from "../../../ServiceLocator.ts";

export default function (services: ServiceLocator) {
	const router = Router();

	router.get("/system/metrics", (req: Request, res: Response) => {
		res.send({
			samples: services.getMetricService().getSamples()
		} satisfies MetricsState);
	});

	return router;
}
