import crypto from "crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import LibreLinkUpClient, {
	LIBRE_LINK_UP_URL
} from "../../src/service/integration/librelinkup/LibreLinkUpClient.ts";

const mockFetch = vi.fn();

const measurement = {
	Value: 5.6,
	isHigh: false,
	isLow: true,
	TrendArrow: 2,
	FactoryTimestamp: "4/5/2026 6:07:08 AM"
};

function jsonResponse(body: unknown, status = 200) {
	return Promise.resolve(
		new Response(JSON.stringify(body), {
			status,
			headers: { "content-type": "application/json" }
		})
	);
}

function loginResponse(token = "token-1", userId = "user-1") {
	return { status: 0, data: { user: { id: userId }, authTicket: { token } } };
}

const connectionsResponse = {
	status: 0,
	data: [{ patientId: "patient-1" }, { patientId: "patient-2" }]
};

function graphResponse(glucoseMeasurement: unknown = measurement) {
	return { status: 0, data: { connection: { glucoseMeasurement } } };
}

/** Routes requests by method and path to queued responses. */
function route(
	routes: Record<string, (() => Promise<Response>)[]>
): (url: string, init: RequestInit) => Promise<Response> {
	return (url: string, init: RequestInit) => {
		const key = `${init.method ?? "GET"} ${url}`;
		const handler = routes[key]?.shift();

		if (!handler) {
			throw new Error(`Unexpected request ${key}`);
		}

		return handler();
	};
}

function requests() {
	return mockFetch.mock.calls.map(([url, init]) => {
		const { method, headers, body } = init as RequestInit;
		return {
			key: `${method ?? "GET"} ${String(url)}`,
			headers: headers as Record<string, string>,
			body
		};
	});
}

beforeEach(() => {
	mockFetch.mockReset();
	vi.stubGlobal("fetch", mockFetch);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test("Logs in, finds the first patient and reads the current measurement", async () => {
	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [
				() => jsonResponse(loginResponse())
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections`]: [
				() => jsonResponse(connectionsResponse)
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections/patient-1/graph`]: [
				() => jsonResponse(graphResponse())
			]
		})
	);
	const client = new LibreLinkUpClient("user@example.com", "secret");

	const reading = await client.readCurrent();

	expect(reading).toEqual({
		value: 5.6,
		isHigh: false,
		isLow: true,
		trend: "FortyFiveDown",
		date: new Date("2026-04-05T06:07:08.000Z")
	});

	const [login, connections, graph] = requests();
	expect(JSON.parse(login?.body as string)).toEqual({
		email: "user@example.com",
		password: "secret"
	});
	expect(login?.headers).toEqual(
		expect.objectContaining({
			product: "llu.android",
			version: "4.12.0",
			"account-id": ""
		})
	);
	expect(login?.headers.authorization).toBeUndefined();

	const accountIdHash = crypto
		.createHash("sha256")
		.update("user-1")
		.digest("hex");
	for (const request of [connections, graph]) {
		expect(request?.headers).toEqual(
			expect.objectContaining({
				authorization: "Bearer token-1",
				"account-id": accountIdHash
			})
		);
	}
});

test("Reuses the session and patient between reads", async () => {
	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [
				() => jsonResponse(loginResponse())
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections`]: [
				() => jsonResponse(connectionsResponse)
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections/patient-1/graph`]: [
				() => jsonResponse(graphResponse()),
				() => jsonResponse(graphResponse({ ...measurement, Value: 7 }))
			]
		})
	);
	const client = new LibreLinkUpClient("user@example.com", "secret");

	await client.readCurrent();
	const reading = await client.readCurrent();

	expect(reading.value).toBe(7);
	expect(mockFetch).toHaveBeenCalledTimes(4);
});

test("Logs in again and retries once when a read fails", async () => {
	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [
				() => jsonResponse(loginResponse("token-1")),
				() => jsonResponse(loginResponse("token-2"))
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections`]: [
				() => jsonResponse(connectionsResponse)
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections/patient-1/graph`]: [
				() => jsonResponse(graphResponse()),
				() => jsonResponse({ message: "expired" }, 401),
				() => jsonResponse(graphResponse({ ...measurement, Value: 8 }))
			]
		})
	);
	const client = new LibreLinkUpClient("user@example.com", "secret");

	await client.readCurrent();
	const reading = await client.readCurrent();

	expect(reading.value).toBe(8);
	expect(requests().at(-1)?.headers.authorization).toBe("Bearer token-2");
});

test("Follows a region redirect on login", async () => {
	const regionUrl = "https://api-eu.libreview.io";
	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [
				() =>
					jsonResponse({
						status: 0,
						data: { redirect: true, region: "eu" }
					})
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/config/country?country=DE`]: [
				() =>
					jsonResponse({
						status: 0,
						data: { regionalMap: { eu: { lslApi: regionUrl } } }
					})
			],
			[`POST ${regionUrl}/llu/auth/login`]: [
				() => jsonResponse(loginResponse())
			],
			[`GET ${regionUrl}/llu/connections`]: [
				() => jsonResponse(connectionsResponse)
			],
			[`GET ${regionUrl}/llu/connections/patient-1/graph`]: [
				() => jsonResponse(graphResponse())
			]
		})
	);
	const client = new LibreLinkUpClient("user@example.com", "secret");

	await expect(client.readCurrent()).resolves.toEqual(
		expect.objectContaining({ value: 5.6 })
	);
	expect(client.baseUrl).toBe(regionUrl);
});

test("Rejects unknown regions and repeated redirects", async () => {
	const redirect = () =>
		jsonResponse({ status: 0, data: { redirect: true, region: "xx" } });
	const countries = (lslApi?: string) => () =>
		jsonResponse({
			status: 0,
			data: { regionalMap: lslApi ? { xx: { lslApi } } : { eu: {} } }
		});

	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [redirect],
			[`GET ${LIBRE_LINK_UP_URL}/llu/config/country?country=DE`]: [
				countries()
			]
		})
	);
	await expect(new LibreLinkUpClient("u", "p").login()).rejects.toThrow(
		'Unable to find LibreLinkUp region "xx". Available regions are eu.'
	);

	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [redirect],
			[`GET ${LIBRE_LINK_UP_URL}/llu/config/country?country=DE`]: [
				countries("https://other")
			],
			["POST https://other/llu/auth/login"]: [redirect]
		})
	);
	await expect(new LibreLinkUpClient("u", "p").login()).rejects.toThrow(
		"LibreLinkUp login redirected more than once."
	);
});

test("Reports login failures", async () => {
	const client = new LibreLinkUpClient("u", "p");

	mockFetch.mockImplementationOnce(() => jsonResponse({ status: 2 }));
	await expect(client.login()).rejects.toThrow(
		"LibreLinkUp login failed, check the LibreLinkUp account credentials."
	);

	mockFetch.mockImplementationOnce(() =>
		jsonResponse({ status: 4, data: { step: { componentName: "tou" } } })
	);
	await expect(client.login()).rejects.toThrow(
		"LibreLinkUp account requires action: tou."
	);

	mockFetch.mockImplementationOnce(() =>
		jsonResponse({ status: 0, data: {} })
	);
	await expect(client.login()).rejects.toThrow(
		"LibreLinkUp login response is missing the token."
	);

	mockFetch.mockImplementationOnce(() => jsonResponse({}, 500));
	await expect(client.login()).rejects.toThrow(
		"LibreLinkUp request POST /llu/auth/login failed with status 500."
	);
});

test("Rejects accounts without followed patients", async () => {
	mockFetch.mockImplementation(
		route({
			[`POST ${LIBRE_LINK_UP_URL}/llu/auth/login`]: [
				() => jsonResponse(loginResponse()),
				() => jsonResponse(loginResponse())
			],
			[`GET ${LIBRE_LINK_UP_URL}/llu/connections`]: [
				() => jsonResponse({ status: 0, data: [] }),
				() => jsonResponse({ status: 0, data: [] })
			]
		})
	);

	await expect(new LibreLinkUpClient("u", "p").readCurrent()).rejects.toThrow(
		"LibreLinkUp account does not follow any patients."
	);
});

test("Maps trend arrows and rejects invalid measurements", async () => {
	const client = new LibreLinkUpClient("u", "p");
	client.token = "token";
	client.patientId = "patient-1";

	const readWith = (glucoseMeasurement: unknown) => {
		mockFetch.mockImplementationOnce(() =>
			jsonResponse(graphResponse(glucoseMeasurement))
		);
		return client.fetchCurrent();
	};

	const trends: [number | undefined, string][] = [
		[undefined, "Flat"],
		[0, "Flat"],
		[1, "SingleDown"],
		[3, "Flat"],
		[4, "FortyFiveUp"],
		[5, "SingleUp"],
		[6, "NotComputable"],
		[9, "Flat"]
	];
	for (const [TrendArrow, trend] of trends) {
		await expect(readWith({ ...measurement, TrendArrow })).resolves.toEqual(
			expect.objectContaining({ trend })
		);
	}

	await expect(readWith(null)).rejects.toThrow(
		"LibreLinkUp response has no glucose measurement."
	);
	await expect(readWith({ ...measurement, Value: "5" })).rejects.toThrow(
		"LibreLinkUp response has no glucose measurement."
	);
	await expect(
		readWith({ ...measurement, FactoryTimestamp: "not a date" })
	).rejects.toThrow(
		'LibreLinkUp measurement has an invalid timestamp "not a date".'
	);
});
