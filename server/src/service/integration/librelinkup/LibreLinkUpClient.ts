import crypto from "crypto";

export const LIBRE_LINK_UP_URL = "https://api-us.libreview.io";
export const LIBRE_LINK_UP_VERSION = "4.12.0";

const PATH_LOGIN = "/llu/auth/login";
const PATH_CONNECTIONS = "/llu/connections";
const PATH_COUNTRIES = "/llu/config/country?country=DE";

const STATUS_BAD_CREDENTIALS = 2;
const STATUS_ACTION_REQUIRED = 4;

/** Trend names indexed by the TrendArrow value of a glucose measurement. */
export const TRENDS = [
	"NotComputable",
	"SingleDown",
	"FortyFiveDown",
	"Flat",
	"FortyFiveUp",
	"SingleUp",
	"NotComputable"
] as const;

export type Trend = (typeof TRENDS)[number];

export interface GlucoseReading {
	value: number;
	isHigh: boolean;
	isLow: boolean;
	trend: Trend;
	date: Date;
}

interface GlucoseMeasurement {
	Value: number;
	isHigh: boolean;
	isLow: boolean;
	TrendArrow?: number;
	FactoryTimestamp: string;
}

interface LoginResponse {
	status: number;
	data?: {
		redirect?: boolean;
		region?: string;
		step?: { componentName?: string };
		user?: { id?: string };
		authTicket?: { token?: string };
	};
}

/**
 * Minimal LibreLinkUp API client for reading the latest glucose measurement
 * of the first followed patient.
 */
export default class LibreLinkUpClient {
	username: string;
	password: string;
	baseUrl = LIBRE_LINK_UP_URL;
	token: string | undefined;
	accountIdHash: string | undefined;
	patientId: string | undefined;

	constructor(username: string, password: string) {
		this.username = username;
		this.password = password;
	}

	/** Reads the current glucose measurement, logging in when needed. */
	async readCurrent(): Promise<GlucoseReading> {
		if (!this.token) {
			await this.login();

			return this.fetchCurrent();
		}

		try {
			return await this.fetchCurrent();
		} catch {
			// The session may have expired, log in again and retry once.
			await this.login();

			return this.fetchCurrent();
		}
	}

	async login(allowRedirect = true): Promise<void> {
		this.token = undefined;
		this.accountIdHash = undefined;

		const response = (await this.request("POST", PATH_LOGIN, {
			email: this.username,
			password: this.password
		})) as LoginResponse;

		if (response.status === STATUS_BAD_CREDENTIALS) {
			throw new Error(
				"LibreLinkUp login failed, check the LibreLinkUp account credentials."
			);
		}

		if (response.status === STATUS_ACTION_REQUIRED) {
			throw new Error(
				`LibreLinkUp account requires action: ${response.data?.step?.componentName ?? "unknown"}. Log in with the app and complete it.`
			);
		}

		if (response.data?.redirect) {
			if (!allowRedirect) {
				throw new Error("LibreLinkUp login redirected more than once.");
			}

			this.baseUrl = await this.getRegionUrl(response.data.region);

			return this.login(false);
		}

		const token = response.data?.authTicket?.token;
		const accountId = response.data?.user?.id;

		if (typeof token !== "string" || typeof accountId !== "string") {
			throw new Error("LibreLinkUp login response is missing the token.");
		}

		this.token = token;
		this.accountIdHash = crypto
			.createHash("sha256")
			.update(accountId)
			.digest("hex");
	}

	async getRegionUrl(region: string | undefined): Promise<string> {
		const response = (await this.request("GET", PATH_COUNTRIES)) as {
			data?: { regionalMap?: Record<string, { lslApi?: string }> };
		};
		const regionalMap = response.data?.regionalMap ?? {};
		const url = region ? regionalMap[region]?.lslApi : undefined;

		if (typeof url !== "string") {
			throw new Error(
				`Unable to find LibreLinkUp region "${String(region)}". Available regions are ${Object.keys(regionalMap).join(", ")}.`
			);
		}

		return url;
	}

	async fetchCurrent(): Promise<GlucoseReading> {
		this.patientId ??= await this.fetchPatientId();

		const response = (await this.request(
			"GET",
			`${PATH_CONNECTIONS}/${encodeURIComponent(this.patientId)}/graph`
		)) as { data?: { connection?: { glucoseMeasurement?: unknown } } };

		return toReading(response.data?.connection?.glucoseMeasurement);
	}

	async fetchPatientId(): Promise<string> {
		const response = (await this.request("GET", PATH_CONNECTIONS)) as {
			data?: { patientId?: unknown }[];
		};
		const patientId = response.data?.[0]?.patientId;

		if (typeof patientId !== "string") {
			throw new Error(
				"LibreLinkUp account does not follow any patients."
			);
		}

		return patientId;
	}

	async request(method: string, path: string, body?: unknown) {
		const headers: Record<string, string> = {
			"cache-control": "no-cache",
			"content-type": "application/json",
			product: "llu.android",
			version: LIBRE_LINK_UP_VERSION,
			"account-id": this.accountIdHash ?? ""
		};

		if (this.token) {
			headers.authorization = `Bearer ${this.token}`;
		}

		const response = await fetch(`${this.baseUrl}${path}`, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body)
		});

		if (!response.ok) {
			throw new Error(
				`LibreLinkUp request ${method} ${path} failed with status ${String(response.status)}.`
			);
		}

		return (await response.json()) as unknown;
	}
}

/** Missing, zero and unknown trend arrows are reported as "Flat". */
function toTrend(trendArrow: number | undefined): Trend {
	if (!trendArrow) {
		return "Flat";
	}

	return TRENDS[trendArrow] ?? "Flat";
}

function toReading(measurement: unknown): GlucoseReading {
	const m = measurement as Partial<GlucoseMeasurement> | undefined;

	if (
		typeof m?.Value !== "number" ||
		typeof m.isHigh !== "boolean" ||
		typeof m.isLow !== "boolean" ||
		typeof m.FactoryTimestamp !== "string"
	) {
		throw new Error("LibreLinkUp response has no glucose measurement.");
	}

	// FactoryTimestamp is in UTC, e.g. "4/5/2026 6:07:08 AM".
	const date = new Date(`${m.FactoryTimestamp} UTC`);

	if (Number.isNaN(date.getTime())) {
		throw new Error(
			`LibreLinkUp measurement has an invalid timestamp "${m.FactoryTimestamp}".`
		);
	}

	return {
		value: m.Value,
		isHigh: m.isHigh,
		isLow: m.isLow,
		trend: toTrend(m.TrendArrow),
		date
	};
}
