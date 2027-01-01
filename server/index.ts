import path from "path";
import logger from "./src/util/log/logger.ts";
import Koti from "./src/Koti.ts";
import { redirectConsole } from "./src/util/log/LogUtil.ts";

redirectConsole();

const configDir = path.resolve("conf");
let koti = createKoti();
let restarting = false;

function createKoti(): Koti {
	return new Koti(configDir, () => {
		restart().catch((e: unknown) => {
			logger.error(e, "A problem occurred while restarting Koti.");
			process.exit(1);
		});
	});
}

// Restarts Koti with the configuration on disk. If the saved configuration
// cannot be loaded, the configuration saved before is restored instead. Other
// failures, e.g. an integration whose service is down, keep the saved
// configuration: the process exits and systemd starts it again.
async function restart(): Promise<void> {
	if (restarting) {
		return;
	}

	restarting = true;
	logger.info("Restarting Koti...");

	try {
		const previous = koti;

		await previous.stop();

		try {
			koti = createKoti();
		} catch (e) {
			logger.error(
				e,
				"Failed to load the saved configuration, restoring the previous one."
			);
			previous.services.getAssetService().restoreConfig();
			koti = createKoti();
		}

		await koti.start();
	} finally {
		restarting = false;
	}
}

function onInterrupt() {
	koti.stop()
		.then(() => {
			process.exit(0);
		})
		.catch((e: unknown) => {
			logger.error(e, "A problem occurred while stopping Koti.");
			process.exit(1);
		});
}

process.on("SIGINT", () => {
	onInterrupt();
});

process.on("unhandledRejection", (reason: unknown) => {
	logger.error(reason, "Unhandled promise rejection.");
});

process.on("SIGTERM", () => {
	onInterrupt();
});

koti.start().catch((e: unknown) => {
	logger.error(e, "A problem occurred while starting Koti.");
	process.exit(1);
});
