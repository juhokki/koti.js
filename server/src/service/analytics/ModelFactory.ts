import {
	createAnthropic,
	type AnthropicLanguageModelOptions
} from "@ai-sdk/anthropic";
import {
	createGoogleGenerativeAI,
	type GoogleLanguageModelOptions
} from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { generateText } from "ai";
import type { ModelSettings } from "./AnalyticsServiceSettings.ts";

export type Model = Pick<
	Parameters<typeof generateText>[0],
	"model" | "providerOptions"
>;

// Models whose declined requests Anthropic can retry on another model.
const FALLBACK_MODELS = /^claude-(opus-5|sonnet-5-[56]|fable-5-[12])/;

export default class ModelFactory {
	settings: ModelSettings;

	constructor(settings: ModelSettings) {
		this.settings = settings;
	}

	// Whether the settings needed for using the provider have been given.
	isConfigured(): boolean {
		const { provider, apiKey, baseUrl } = this.settings;

		return Boolean(provider === "openai-compatible" ? baseUrl : apiKey);
	}

	create(modelId: string): Model {
		const { provider, apiKey, baseUrl = "" } = this.settings;

		switch (provider) {
			case "anthropic":
				return {
					model: createAnthropic({ apiKey })(modelId),
					providerOptions: {
						anthropic: {
							effort: "medium",
							// The steps of an answer share most of their input.
							cacheControl: { type: "ephemeral" },
							...(FALLBACK_MODELS.test(modelId) && {
								fallbacks: "default"
							})
						} satisfies AnthropicLanguageModelOptions
					}
				};
			// Gemini 3 or later: older ones cannot use tools in the checks.
			case "google":
				return {
					model: createGoogleGenerativeAI({ apiKey })(modelId),
					providerOptions: {
						google: {
							thinkingConfig: { thinkingLevel: "medium" }
						} satisfies GoogleLanguageModelOptions
					}
				};
			case "openai-compatible":
				return {
					model: createOpenAICompatible({
						name: "openai-compatible",
						apiKey,
						baseURL: baseUrl,
						includeUsage: true,
						supportsStructuredOutputs: true
					})(modelId)
				};
			default:
				throw new Error(`Unknown AI provider ${provider}`);
		}
	}
}
