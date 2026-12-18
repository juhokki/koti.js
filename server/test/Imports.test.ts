import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import { expect, test } from "vitest";

const serverDir = fileURLToPath(new URL("..", import.meta.url));

// Loads every server module in plain Node, as `npm start` does. Vitest adds
// default exports to ES modules, so import problems after dependency
// updates (e.g. a removed default export) only show up outside of it.
test("All server modules can be imported in Node", () => {
	const output = execFileSync(
		process.execPath,
		[
			"--input-type=module",
			"--eval",
			'const { default: Koti } = await import("./src/Koti.ts"); console.log(typeof Koti);'
		],
		{ cwd: serverDir, encoding: "utf8", stdio: "pipe" }
	);

	expect(output.trim()).toBe("function");
});
