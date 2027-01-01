import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { MeasurementType } from "../../../shared/constants.ts";
import type { User } from "../../../shared/model.ts";
import Asset from "../../src/model/Asset.js";
import Device from "../../src/model/Device.js";
import Measurement from "../../src/model/Measurement.js";
import LogService from "../../src/service/log/LogService.js";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import { LogBuffer } from "../../src/util/log/LogBuffer.js";

type MockOptions = NonNullable<
	ConstructorParameters<typeof MockLanguageModelV4>[0]
>;
type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>;
export type StreamPart =
	StreamResult["stream"] extends ReadableStream<infer T> ? T : never;

const usage = {
	inputTokens: {
		total: 100,
		noCache: 100,
		cacheRead: undefined,
		cacheWrite: undefined
	},
	outputTokens: { total: 10, text: 10, reasoning: undefined }
};

export const user = {
	username: "test",
	locale: "fi",
	role: "user"
} satisfies User;

export function createServices({
	readSummary = () => Promise.resolve([]),
	readMeasurementValues = () => Promise.resolve([]),
	samples = []
}: {
	readSummary?: unknown;
	readMeasurementValues?: unknown;
	samples?: object[];
} = {}) {
	const logBuffer = new LogBuffer(1000);
	const devices = [
		new Device(
			"sauna",
			"RestApiIntegration",
			"RuuviTag",
			"Sauna",
			"hot_tub",
			[
				new Measurement(
					"sauna",
					"temperature",
					"Lämpötila",
					MeasurementType.Number,
					"°C",
					"thermostat",
					false,
					undefined,
					undefined,
					[
						{
							name: "Action",
							trigger: "onChange",
							script: "secret script"
						}
					],
					[{ name: "Hot", type: "value.upper-limit", limit: 90 }],
					[
						{
							name: "Evening",
							type: "suncalc",
							options: {
								lat: 60.123,
								lng: 24.987,
								property: "sunset"
							},
							value: 1
						}
					]
				),
				new Measurement(
					"sauna",
					"door",
					"Ovi",
					MeasurementType.Boolean,
					"",
					"door_front"
				)
			]
		)
	];
	const services = new ServiceLocator(
		new Map(
			Object.entries({
				AssetService: {
					getAssets: () => [
						new Asset("home", "Koti", "home", [], ["sauna"], null)
					],
					getDevices: () => devices,
					getMeasurement: (deviceId: string, id: string) => {
						const measurement = devices
							.find((device) => device.id === deviceId)
							?.measurements.find(
								(measurement) => measurement.id === id
							);

						if (!measurement) {
							throw new Error("Measurement not found.");
						}

						return measurement;
					}
				},
				DataService: {
					readLatestValue: (_: string, id: string) =>
						id === "temperature"
							? { value: 72.5, time: Date.now() }
							: undefined,
					readSummary,
					readMeasurementValues
				},
				AlarmService: {
					getAlarms: () => [
						{
							deviceId: "sauna",
							deviceName: "Sauna",
							measurementId: "temperature",
							measurementName: "Lämpötila",
							name: "Hot",
							type: "value.upper-limit",
							time: Date.now()
						}
					]
				},
				MetricService: { getSamples: () => samples }
			})
		) as unknown as Map<string, ServiceBase>
	);
	services.set("LogService", new LogService(services, logBuffer));

	return { services, logBuffer };
}

export function createTextParts(
	texts: string[],
	finishReason: "stop" | "length" | "content-filter" = "stop"
): StreamPart[] {
	return [
		{ type: "stream-start", warnings: [] },
		{ type: "text-start", id: "1" },
		...texts.map((delta) => ({
			type: "text-delta" as const,
			id: "1",
			delta
		})),
		{ type: "text-end", id: "1" },
		{
			type: "finish",
			finishReason: { unified: finishReason, raw: undefined },
			usage
		}
	];
}

export function createToolParts(toolName: string, input: object): StreamPart[] {
	return [
		{ type: "stream-start", warnings: [] },
		{
			type: "tool-call",
			toolCallId: "call-1",
			toolName,
			input: JSON.stringify(input)
		},
		{
			type: "finish",
			finishReason: { unified: "tool-calls", raw: undefined },
			usage
		}
	];
}

/** A model that answers each step of a chat with the next list of parts. */
export function createStreamModel(...steps: StreamPart[][]) {
	let step = 0;

	return new MockLanguageModelV4({
		doStream: () =>
			Promise.resolve({
				stream: simulateReadableStream({
					chunks: steps[step++] ?? [],
					initialDelayInMs: null,
					chunkDelayInMs: null
				})
			})
	});
}

/** A model that answers a check with the given text. */
export function createTextModel(
	text: string | ((signal?: AbortSignal) => Promise<string>)
): MockLanguageModelV4 {
	return new MockLanguageModelV4({
		doGenerate: (async ({ abortSignal }) => ({
			content: [
				{
					type: "text",
					text:
						typeof text === "string"
							? text
							: await text(abortSignal)
				}
			],
			finishReason: { unified: "stop", raw: undefined },
			usage,
			warnings: []
		})) as MockOptions["doGenerate"]
	});
}

/** A model that uses a tool on every step where it is allowed to. */
export function createEndlessModel(text: string) {
	return new MockLanguageModelV4({
		doGenerate: (({ toolChoice }) =>
			Promise.resolve({
				content: [
					toolChoice?.type === "none"
						? { type: "text", text }
						: {
								type: "tool-call",
								toolCallId: "call-1",
								toolName: "getAlarms",
								input: "{}"
							}
				],
				finishReason: {
					unified:
						toolChoice?.type === "none" ? "stop" : "tool-calls",
					raw: undefined
				},
				usage,
				warnings: []
			})) as MockOptions["doGenerate"],
		doStream: ({ toolChoice }) =>
			Promise.resolve({
				stream: simulateReadableStream({
					chunks:
						toolChoice?.type === "none"
							? createTextParts([text])
							: createToolParts("getAlarms", {}),
					initialDelayInMs: null,
					chunkDelayInMs: null
				})
			})
	});
}
