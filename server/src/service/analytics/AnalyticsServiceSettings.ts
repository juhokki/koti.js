export interface ModelSettings {
	// "anthropic", "google" (Gemini) or "openai-compatible".
	provider: string;
	apiKey?: string;
	// Address of an OpenAI compatible service, e.g. a local Ollama.
	baseUrl?: string;
}

export default interface AnalyticsServiceSettings extends ModelSettings {
	// Findings are saved here. Created when missing.
	file: string;
	model: string;
	// Model for the checks, by default the same.
	checkModel?: string;
	// 0 turns the scheduled checks off.
	checkIntervalHours?: number;
	// Questions of a user in a day.
	maxDailyQuestions?: number;
}
