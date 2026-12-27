import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		clearMocks: true,
		coverage: {
			provider: "istanbul",
			include: ["src/", "index.ts"]
		}
	}
});
