import { expect, test, vi } from "vitest";
import Koti from "../src/Koti.js";

const mockConfig = vi.hoisted(() => ({}));

vi.mock("../src/util/FileUtil.js", () => ({
	readConfigFile: vi.fn().mockReturnValue(mockConfig)
}));

vi.mock("../src/service/asset/AssetService.js");
vi.mock("../src/service/shoppinglist/ShoppingListService.js");
vi.mock("../src/service/recipe/RecipeService.js");
vi.mock("../src/service/user/UserService.js");
vi.mock("../src/service/data/DataService.js");
vi.mock("../src/service/action/ActionService.js");
vi.mock("../src/service/integration/IntegrationService.js");
vi.mock("../src/service/alarm/AlarmService.js");
vi.mock("../src/service/system/SystemService.js");
vi.mock("../src/service/pushapi/PushApiService.js");
vi.mock("../src/service/scheduler/SchedulerService.js");
vi.mock("../src/service/http/HttpService.js");
vi.mock("../src/service/metric/MetricService.js");
vi.mock("../src/service/analytics/AnalyticsService.js");

test("Koti restarts when a service requests it, once", async () => {
	const onRestart = vi.fn();
	const koti = new Koti("settings.json", onRestart);

	koti.services.requestRestart();
	koti.services.requestRestart();

	expect(onRestart).not.toHaveBeenCalled();
	await new Promise((resolve) => setImmediate(resolve));
	expect(onRestart).toHaveBeenCalledOnce();
	expect(koti.services.restartRequested).toBe(true);
});

test("Restart requests are ignored without a restart handler", async () => {
	const koti = new Koti("settings.json");

	koti.services.requestRestart();
	await new Promise((resolve) => setImmediate(resolve));

	expect(koti.services.restartHandler).toBe(null);
});

test("Koti is created", () => {
	const koti = new Koti("settings.json");
	expect(koti).not.toBe(null);
});

test("Koti starts and stops services", async () => {
	const koti = new Koti("settings.json");
	const services = Array.from(koti.services.values());
	const startSpies = [];
	const stopSpies = [];

	for (const service of services) {
		startSpies.push(vi.spyOn(service, "start"));
		stopSpies.push(vi.spyOn(service, "stop"));
	}

	await koti.start();

	for (const spy of startSpies) {
		expect(spy).toHaveBeenCalled();
	}

	await koti.stop();

	for (const spy of stopSpies) {
		expect(spy).toHaveBeenCalled();
	}
});

test("Koti stops services in reverse start order", async () => {
	const koti = new Koti("settings.json");
	const services = Array.from(koti.services.values());
	const started: unknown[] = [];
	const stopped: unknown[] = [];

	for (const service of services) {
		vi.spyOn(service, "start").mockImplementation(() => {
			started.push(services.indexOf(service));
			return Promise.resolve();
		});
		vi.spyOn(service, "stop").mockImplementation(() => {
			stopped.push(services.indexOf(service));
			return Promise.resolve();
		});
	}

	await koti.start();
	await koti.stop();

	const order = services.map((_, index) => index);

	expect(started).toEqual(order);
	expect(stopped).toEqual([...order].reverse());
});

test("Koti starts actions before integrations", () => {
	const koti = new Koti("settings.json");
	const names = koti.services.getNames();

	expect(names.indexOf("ActionService")).toBeLessThan(
		names.indexOf("IntegrationService")
	);
	expect(names.indexOf("DataService")).toBeLessThan(
		names.indexOf("IntegrationService")
	);
	expect(names[0]).toBe("LogService");
	// Open answers of the AI must end before the HTTP server can stop.
	expect(names.slice(-3)).toEqual([
		"HttpService",
		"AnalyticsService",
		"MetricService"
	]);
});

test("Koti calls afterStart once all services have started", async () => {
	const koti = new Koti("settings.json");
	const services = Array.from(koti.services.values());
	const calls: string[] = [];

	for (const service of services) {
		vi.spyOn(service, "start").mockImplementation(() => {
			calls.push("start");
			return Promise.resolve();
		});
		vi.spyOn(service, "afterStart").mockImplementation(() => {
			calls.push("afterStart");
		});
	}

	await koti.start();

	expect(calls).toEqual([
		...services.map(() => "start"),
		...services.map(() => "afterStart")
	]);

	await koti.stop();
});
