import { Router } from "express";
import getUserRouter from "./user.ts";
import getUsersRouter from "./users.ts";
import getValuesRouter from "./values.ts";
import getSystemRouter from "./system.ts";
import getLogsRouter from "./logs.ts";
import getMetricsRouter from "./metrics.ts";
import getAnalyticsRouter from "./analytics.ts";
import getRecipesRouter from "./recipes.ts";
import getShoppingListRouter from "./shoppinglist.ts";
import getActionsRouter from "./actions.ts";
import { requireAdmin, restrictApiRole } from "../../middleware/role.ts";
import type ServiceLocator from "../../../ServiceLocator.ts";

export default function (services: ServiceLocator) {
	const router = Router();

	router.use(restrictApiRole);
	router.use("/system", requireAdmin);

	router.use(getUserRouter(services));
	router.use(getValuesRouter(services));
	router.use(getSystemRouter(services));
	router.use(getLogsRouter(services));
	router.use(getMetricsRouter(services));
	router.use(getAnalyticsRouter(services));
	router.use(getUsersRouter(services));
	router.use(getRecipesRouter(services));
	router.use(getShoppingListRouter(services));
	router.use(getActionsRouter(services));

	return router;
}
