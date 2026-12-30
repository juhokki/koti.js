import { expect, test, vi } from "vitest";
import DatabaseFactory from "../../src/service/data/database/DatabaseFactory.js";
import type DatabaseSettings from "../../src/service/data/database/DatabaseSettings.js";
import type TimescaleDatabaseSettings from "../../src/service/data/database/timescale/TimescaleDatabaseSettings.js";

const mockTimescaleDatabase = vi.hoisted(() => vi.fn());

vi.mock("../../src/service/data/database/timescale/TimescaleDatabase", () => ({
	default: mockTimescaleDatabase
}));

test("TimescaleDatabase is created", () => {
	const options = {
		type: "timescale",
		settings: {
			host: "",
			port: 0,
			database: "",
			user: "",
			password: ""
		} satisfies TimescaleDatabaseSettings
	} satisfies DatabaseSettings;

	const factory = new DatabaseFactory(options);

	factory.create();

	expect(mockTimescaleDatabase).toHaveBeenCalled();
});

test("Rejects an unknown database type", () => {
	const factory = new DatabaseFactory({ type: "unknown", settings: {} });

	expect(() => factory.create()).toThrow("Unknown database type unknown");
});
