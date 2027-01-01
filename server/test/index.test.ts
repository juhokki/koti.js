import path from "path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

interface MockKoti {
	configDir: string;
	onRestart: () => void;
	start: ReturnType<typeof vi.fn>;
	stop: ReturnType<typeof vi.fn>;
	restoreConfig: ReturnType<typeof vi.fn>;
}

const created = vi.hoisted(() => [] as MockKoti[]);
const makeKoti = vi.hoisted(
	() =>
		(configDir: string, onRestart: () => void): MockKoti => {
			const restoreConfig = vi.fn();
			return {
				configDir,
				onRestart,
				start: vi.fn(() => Promise.resolve()),
				stop: vi.fn(() => Promise.resolve()),
				restoreConfig,
				services: { getAssetService: () => ({ restoreConfig }) }
			} as MockKoti;
		}
);
const createKoti = vi.hoisted(() => vi.fn(makeKoti));

vi.mock("../src/Koti.ts", () => ({
	default: vi.fn(function (configDir: string, onRestart: () => void) {
		const koti = createKoti(configDir, onRestart);
		created.push(koti);
		return koti;
	})
}));
vi.mock("../src/util/log/LogUtil.ts", () => ({ redirectConsole: vi.fn() }));
vi.mock("../src/util/log/logger.ts", () => ({
	default: { info: vi.fn(), error: vi.fn() }
}));

const processHandlers = new Map<string, (...args: unknown[]) => void>();
let exit: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	vi.resetModules();
	created.length = 0;
	processHandlers.clear();
	vi.spyOn(process, "on").mockImplementation(((
		event: string,
		handler: (...args: unknown[]) => void
	) => {
		processHandlers.set(event, handler);
		return process;
	}) as typeof process.on);
	exit = vi
		.spyOn(process, "exit")
		.mockImplementation((() => undefined) as typeof process.exit);
});

afterEach(() => {
	vi.restoreAllMocks();
});

async function startIndex() {
	await import("../index.ts");
	await vi.waitFor(() => {
		expect(created[0]?.start).toHaveBeenCalled();
	});
	const koti = created[0];
	if (!koti) {
		throw new Error("Koti was not created.");
	}
	return koti;
}

function flush() {
	return new Promise((resolve) => setTimeout(resolve));
}

test("Starts Koti with the conf folder", async () => {
	const koti = await startIndex();

	expect(koti.configDir).toBe(path.resolve("conf"));
	expect(exit).not.toHaveBeenCalled();
});

test("Exits when Koti fails to start", async () => {
	createKoti.mockImplementationOnce((configDir, onRestart) => {
		const koti = makeKoti(configDir, onRestart);
		koti.start.mockRejectedValue(new Error("fail"));
		return koti;
	});

	await startIndex();
	await flush();

	expect(exit).toHaveBeenCalledWith(1);
});

test("Restart stops the running Koti and starts a new one", async () => {
	const first = await startIndex();

	first.onRestart();
	await flush();

	const second = created[1];
	expect(first.stop).toHaveBeenCalledOnce();
	expect(second?.start).toHaveBeenCalledOnce();
	expect(first.restoreConfig).not.toHaveBeenCalled();
	expect(exit).not.toHaveBeenCalled();

	// The new Koti can restart again, and the signal handlers stop it.
	second?.onRestart();
	await flush();
	expect(second?.stop).toHaveBeenCalledOnce();
	expect(created[2]?.start).toHaveBeenCalledOnce();

	processHandlers.get("SIGTERM")?.();
	await flush();
	expect(created[2]?.stop).toHaveBeenCalledOnce();
	expect(exit).toHaveBeenCalledWith(0);
});

test("Ignores a restart request while restarting", async () => {
	const first = await startIndex();
	let finishStop = () => {
		/* Set below */
	};
	first.stop.mockReturnValue(
		new Promise<void>((resolve) => {
			finishStop = resolve;
		})
	);

	first.onRestart();
	first.onRestart();
	finishStop();
	await flush();

	expect(first.stop).toHaveBeenCalledOnce();
	expect(created).toHaveLength(2);
});

test("Restores the previous config when the saved one cannot be loaded", async () => {
	const first = await startIndex();
	createKoti.mockImplementationOnce(() => {
		throw new Error("Invalid devices.json");
	});

	first.onRestart();
	await flush();

	expect(first.restoreConfig).toHaveBeenCalledOnce();
	expect(created).toHaveLength(2);
	expect(created[1]?.start).toHaveBeenCalledOnce();
	expect(exit).not.toHaveBeenCalled();
});

test("Exits without restoring when the new Koti fails to start", async () => {
	const first = await startIndex();
	createKoti.mockImplementationOnce((configDir, onRestart) => {
		const koti = makeKoti(configDir, onRestart);
		koti.start.mockRejectedValue(new Error("Port in use"));
		return koti;
	});

	first.onRestart();
	await flush();

	expect(first.restoreConfig).not.toHaveBeenCalled();
	expect(exit).toHaveBeenCalledWith(1);
});

test("Exits with an error when stopping fails on a signal", async () => {
	const koti = await startIndex();
	koti.stop.mockRejectedValue(new Error("fail"));

	processHandlers.get("SIGINT")?.();
	await flush();

	expect(exit).toHaveBeenCalledWith(1);
});
