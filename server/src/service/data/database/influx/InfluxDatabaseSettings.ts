import type DatabaseConnectionSettings from "../DatabaseConnectionSettings.ts";

export default interface InfluxDatabaseSettings extends DatabaseConnectionSettings {
	host: string;
	database: string;
	// Retention policy to write to. Defaults to the default policy of the
	// database, which the values are also read from.
	retentionPolicy?: string;
}
