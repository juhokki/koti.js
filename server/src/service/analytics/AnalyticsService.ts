import { randomUUID } from "crypto";
import {
	generateText,
	isStepCount,
	Output,
	streamText,
	type LanguageModelUsage
} from "ai";
import { z } from "zod";
import type {
	AnalyticsState,
	ChatEvent,
	ChatMessage,
	Finding,
	Parameter
} from "../../../../shared/api.ts";
import {
	ChatErrorCode,
	FindingSeverity,
	isAnalyticsTool,
	MAX_CHAT_MESSAGES
} from "../../../../shared/constants.ts";
import type { User } from "../../../../shared/model.ts";
import logger from "../../util/log/logger.ts";
import ServiceBase from "../ServiceBase.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import type AnalyticsServiceSettings from "./AnalyticsServiceSettings.ts";
import ChatLimitError from "./ChatLimitError.ts";
import FindingStore from "./FindingStore.ts";
import ModelFactory, { type Model } from "./ModelFactory.ts";
import {
	createCheckPrompt,
	getChatInstructions,
	getCheckInstructions
} from "./prompts.ts";
import { createTools } from "./tools.ts";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const DEFAULT_CHECK_INTERVAL_HOURS = 6;
const DEFAULT_MAX_DAILY_QUESTIONS = 50;
// Gives the integrations time to get values after a start.
export const FIRST_CHECK_DELAY_MS = 60_000;
const MAX_CHECK_PERIOD_MS = 7 * DAY_MS;
const CHAT_TIMEOUT_MS = 5 * 60_000;
const CHECK_TIMEOUT_MS = 15 * 60_000;
const MAX_STEPS = 15;
// A longer delay makes setTimeout run immediately.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
const MAX_OUTPUT_TOKENS = 16_000;

// The last step has no tools, so that the AI answers with what it has found
// instead of losing its work to the limit.
const stepLimit = {
	stopWhen: isStepCount(MAX_STEPS),
	prepareStep: ({ stepNumber }: { stepNumber: number }) =>
		stepNumber === MAX_STEPS - 1
			? { toolChoice: "none" as const }
			: undefined
};

const texts = z.object({ fi: z.string(), en: z.string() });
const checkSchema = z.object({
	findings: z.array(
		z.object({
			severity: z.enum(FindingSeverity),
			deviceId: z.string().nullable(),
			measurementId: z.string().nullable(),
			title: texts,
			description: texts
		})
	)
});

// Errors of the AI library have the whole request, with data of the home, so
// only the message is logged.
function logError(error: unknown, message: string) {
	const reason =
		error instanceof Error
			? `${error.name}: ${error.message}`
			: String(error);

	logger.error({ reason }, message);
}

interface Setup {
	store: FindingStore;
	chatModel: Model;
	checkModel: Model;
	// False when checks are only started by hand.
	scheduled: boolean;
	checkIntervalMs: number;
	maxDailyQuestions: number;
}

/** Answers questions about the home and looks for anomalies with an AI. */
export default class AnalyticsService extends ServiceBase {
	private readonly options: AnalyticsServiceSettings | undefined;
	// Undefined when the settings or the API key are missing.
	private readonly setup: Setup | undefined;
	private readonly startedAt = Date.now();
	private readonly stopController = new AbortController();
	private timer: NodeJS.Timeout | undefined;
	private running: Promise<void> | undefined;
	private readonly busyUsers = new Set<string>();
	private questionDay = "";
	private questionCounts = new Map<string, number>();
	private tokens = { input: 0, output: 0 };

	constructor(services: ServiceLocator, options?: AnalyticsServiceSettings) {
		super(services);

		this.options = options;
		this.setup = this.createSetup(options);
	}

	private createSetup(
		options: AnalyticsServiceSettings | undefined
	): Setup | undefined {
		if (!options) {
			return undefined;
		}

		const factory = new ModelFactory(options);

		if (!factory.isConfigured()) {
			return undefined;
		}

		const intervalHours =
			options.checkIntervalHours ?? DEFAULT_CHECK_INTERVAL_HOURS;
		const scheduled = intervalHours > 0;

		try {
			return {
				store: new FindingStore(options.file),
				chatModel: factory.create(options.model),
				checkModel: factory.create(options.checkModel ?? options.model),
				scheduled,
				checkIntervalMs:
					(scheduled ? intervalHours : DEFAULT_CHECK_INTERVAL_HOURS) *
					HOUR_MS,
				maxDailyQuestions:
					options.maxDailyQuestions ?? DEFAULT_MAX_DAILY_QUESTIONS
			};
		} catch (e) {
			// Wrong settings of the analytics must not prevent Koti from
			// starting.
			logger.error(e, "Failed to set up the analytics.");
			return undefined;
		}
	}

	override getParameters(): Parameter[] {
		if (!this.options || !this.setup) {
			return [{ name: "Status", value: "Not set up" }];
		}

		const { lastCheck, findings } = this.setup.store;

		return [
			{ name: "Model", value: this.options.model },
			{
				name: "Model for checks",
				value: this.options.checkModel ?? this.options.model
			},
			{ name: "Findings count", value: findings.length },
			{
				name: "Last check",
				value: lastCheck
					? `${new Date(lastCheck.time).toISOString()}${lastCheck.failed ? " (failed)" : ""}`
					: "-"
			},
			{ name: "Input tokens since start", value: this.tokens.input },
			{ name: "Output tokens since start", value: this.tokens.output }
		];
	}

	override afterStart() {
		this.scheduleCheck();
	}

	override async stop() {
		clearTimeout(this.timer);
		this.stopController.abort();
		await this.running;
	}

	getState(): AnalyticsState {
		return {
			configured: this.setup !== undefined,
			checking: this.running !== undefined,
			lastCheck: this.setup?.store.lastCheck ?? null,
			findings: this.setup?.store.findings ?? []
		};
	}

	// The time of the last check is saved, so restarts do not cause more of
	// them.
	private scheduleCheck(): void {
		if (!this.setup?.scheduled || this.stopController.signal.aborted) {
			return;
		}

		const { store, checkIntervalMs } = this.setup;
		const untilDue = store.lastCheck
			? store.lastCheck.time + checkIntervalMs - Date.now()
			: 0;
		const wait = Math.max(
			Math.min(untilDue, checkIntervalMs),
			FIRST_CHECK_DELAY_MS
		);

		clearTimeout(this.timer);
		this.timer = setTimeout(
			() => {
				if (wait > MAX_TIMEOUT_MS) {
					this.scheduleCheck();
				} else {
					this.startCheck();
				}
			},
			Math.min(wait, MAX_TIMEOUT_MS)
		);
	}

	/** Returns false when a check is already running or cannot be done. */
	startCheck(): boolean {
		if (!this.setup || this.running || this.stopController.signal.aborted) {
			return false;
		}

		this.running = this.check(this.setup).finally(() => {
			this.running = undefined;
			this.scheduleCheck();
		});

		return true;
	}

	// Never rejects.
	private async check({
		store,
		checkModel,
		checkIntervalMs
	}: Setup): Promise<void> {
		const time = Date.now();
		const start = Math.max(
			Math.min(store.checkedUntil ?? time, time - checkIntervalMs),
			time - MAX_CHECK_PERIOD_MS
		);

		logger.info("Checking the home with AI.");

		try {
			const prompt = await createCheckPrompt(
				this.services,
				store,
				this.startedAt,
				start,
				time
			);
			this.stopController.signal.throwIfAborted();

			const { output } = await generateText({
				...checkModel,
				instructions: getCheckInstructions(this.startedAt),
				prompt,
				tools: createTools(this.services, store, this.startedAt),
				output: Output.object({ schema: checkSchema }),
				...stepLimit,
				maxOutputTokens: MAX_OUTPUT_TOKENS,
				timeout: CHECK_TIMEOUT_MS,
				abortSignal: this.stopController.signal,
				onStepEnd: ({ usage }) => {
					this.addUsage(usage);
				}
			});
			const findings = output.findings.map((finding) => ({
				id: randomUUID(),
				time,
				...finding,
				...this.getKnownIds(finding)
			}));

			store.addCheck(time, findings);
			logger.info(
				`Checked the home with AI, ${String(findings.length)} new findings.`
			);
		} catch (e) {
			if (this.stopController.signal.aborted) {
				return;
			}

			logError(e, "Failed to check the home with AI.");
			store.addFailedCheck(time);
		}
	}

	// The AI can make up IDs. The finding is kept without them.
	private getKnownIds({
		deviceId,
		measurementId
	}: Pick<Finding, "deviceId" | "measurementId">) {
		const device = this.services
			.getAssetService()
			.getDevices()
			.find(({ id }) => id === deviceId);
		const measurement = device?.measurements.find(
			({ id }) => id === measurementId
		);

		return {
			deviceId: device?.id ?? null,
			measurementId: measurement?.id ?? null
		};
	}

	/**
	 * Answers the last message. Throws a ChatLimitError before the first event
	 * when the user has to wait. Later problems are sent as an event.
	 */
	async chat(
		{ username, locale }: User,
		messages: ChatMessage[],
		signal: AbortSignal,
		onEvent: (event: ChatEvent) => void
	): Promise<void> {
		if (!this.setup) {
			throw new Error("Analytics has not been set up.");
		}

		this.countQuestion(username, this.setup.maxDailyQuestions);
		this.busyUsers.add(username);

		try {
			await this.answer(this.setup, locale, messages, signal, onEvent);
		} catch (e) {
			if (!signal.aborted) {
				logError(e, "Failed to answer a question with AI.");
				onEvent({ type: "error", code: ChatErrorCode.Failed });
			}
		} finally {
			this.busyUsers.delete(username);
		}
	}

	private async answer(
		{ store, chatModel }: Setup,
		locale: User["locale"],
		messages: ChatMessage[],
		signal: AbortSignal,
		onEvent: (event: ChatEvent) => void
	): Promise<void> {
		const latest = messages.slice(-MAX_CHAT_MESSAGES);
		const result = streamText({
			...chatModel,
			instructions: getChatInstructions(locale, this.startedAt),
			// A chat must start with a message of the user.
			messages: latest
				.slice(latest.findIndex(({ role }) => role === "user"))
				.map(({ role, text }) => ({ role, content: text })),
			tools: createTools(this.services, store, this.startedAt),
			...stepLimit,
			maxOutputTokens: MAX_OUTPUT_TOKENS,
			timeout: CHAT_TIMEOUT_MS,
			abortSignal: AbortSignal.any([signal, this.stopController.signal]),
			onStepEnd: ({ usage }) => {
				this.addUsage(usage);
			},
			// Handled below. The default writes to the console.
			onError: () => undefined
		});
		let text = "";
		let textBeforeStep = "";
		const addText = (added: string) => {
			text += added;
			onEvent({ type: "text", text: added });
		};

		for await (const part of result.stream) {
			switch (part.type) {
				case "start-step":
					textBeforeStep = text;
					break;
				case "reset-step":
					text = textBeforeStep;
					onEvent({ type: "replace", text });
					break;
				case "text-start":
					// Text before and after the use of a tool.
					if (text !== "") {
						addText("\n\n");
					}
					break;
				case "text-delta":
					addText(part.text);
					break;
				case "tool-call":
					if (isAnalyticsTool(part.toolName)) {
						onEvent({ type: "tool", name: part.toolName });
					}
					break;
				case "error":
					throw part.error;
				case "abort":
					throw new Error("Answering was interrupted.");
				case "finish":
					if (part.finishReason === "stop" && text !== "") {
						onEvent({ type: "end" });
					} else {
						logger.warn(
							`AI ended an answer early: ${part.finishReason}.`
						);
						onEvent({
							type: "error",
							code:
								part.finishReason === "content-filter"
									? ChatErrorCode.Declined
									: ChatErrorCode.Incomplete
						});
					}
					break;
			}
		}
	}

	// The counts are kept in memory, so a restart clears them.
	private countQuestion(username: string, maxDailyQuestions: number): void {
		const day = new Date().toDateString();

		if (day !== this.questionDay) {
			this.questionDay = day;
			this.questionCounts.clear();
		}

		if (this.busyUsers.has(username)) {
			throw new ChatLimitError(ChatErrorCode.Busy);
		}

		const count = this.questionCounts.get(username) ?? 0;

		if (count >= maxDailyQuestions) {
			throw new ChatLimitError(ChatErrorCode.DailyLimit);
		}

		this.questionCounts.set(username, count + 1);
	}

	private addUsage({ inputTokens, outputTokens }: LanguageModelUsage): void {
		this.tokens.input += inputTokens ?? 0;
		this.tokens.output += outputTokens ?? 0;
	}
}
