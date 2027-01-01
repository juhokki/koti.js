import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type {
	AnalyticsState,
	ChatEvent,
	ChatMessage,
	Finding
} from "../../../../shared/api";
import type { Device, User } from "../../../../shared/model";
import AnalyticsApi, { ChatError } from "../../../src/api/AnalyticsApi";
import Analytics from "../../../src/components/analytics/Analytics";
import { AssetsContext } from "../../../src/context/AssetsContext";
import { ChatContextProvider } from "../../../src/context/ChatContext";
import { UserContext } from "../../../src/context/UserContext";
import i18next from "../../../src/i18n";

const finding: Finding = {
	id: "1",
	time: Date.now() - 60_000,
	severity: "warning",
	deviceId: "freezer",
	measurementId: "temperature",
	title: { fi: "Pakastin lämpenee", en: "The freezer is warming" },
	description: { fi: "Nousi 5 astetta.", en: "Rose by 5 degrees." }
};
const state: AnalyticsState = {
	configured: true,
	checking: false,
	lastCheck: { time: Date.now() - 60_000, failed: false },
	findings: [finding]
};
const user: User = { username: "test", locale: "fi", role: "user" };
const admin: User = { ...user, role: "admin" };
const devices = [{ id: "freezer", name: "Pakastin" }] as Device[];

interface Answer {
	messages: ChatMessage[];
	signal: AbortSignal;
	send: (event: ChatEvent) => void;
	end: () => void;
	fail: (error: Error) => void;
}
let answers: Answer[];
const mockGetState = vi.fn<() => Promise<AnalyticsState>>();

beforeEach(() => {
	answers = [];
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockGetState.mockResolvedValue(state);
	vi.spyOn(AnalyticsApi, "getState").mockImplementation(mockGetState);
	vi.spyOn(AnalyticsApi, "startCheck").mockResolvedValue();
	vi.spyOn(AnalyticsApi, "ask").mockImplementation(
		(messages, signal, send) =>
			new Promise((end, fail) => {
				answers.push({ messages, signal, send, end, fail });
			})
	);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function getAnswer(index: number): Answer {
	const answer = answers[index];

	if (!answer) {
		throw new Error("The question was not sent.");
	}

	return answer;
}

function getView(currentUser: User | null, view = true) {
	return (
		<UserContext.Provider value={{ user: currentUser, setUser: vi.fn() }}>
			<ChatContextProvider>
				<AssetsContext.Provider value={{ assets: [], devices }}>
					<MemoryRouter>
						{view && (
							<Routes>
								<Route path="/" element={<Analytics />} />
								<Route
									path="/devices/:id"
									element={<p>Device route</p>}
								/>
							</Routes>
						)}
					</MemoryRouter>
				</AssetsContext.Provider>
			</ChatContextProvider>
		</UserContext.Provider>
	);
}

async function renderView(currentUser = user) {
	const view = render(getView(currentUser));
	await waitFor(() => {
		expect(document.querySelector(".loader")).toBeNull();
	});
	return view;
}

function ask(text: string) {
	const input = screen.getByLabelText("Kirjoita kysymys");
	fireEvent.change(input, { target: { value: text } });
	fireEvent.keyDown(input, { key: "Enter" });
}

test("Shows an answer as it is written", async () => {
	await renderView();
	ask(" Onko kylmä? ");
	expect(screen.getByText("Onko kylmä?")).toBeTruthy();
	expect(screen.getByText("Mietitään…")).toBeTruthy();

	act(() => {
		getAnswer(0).send({ type: "tool", name: "getHistory" });
	});
	expect(screen.getByText("Haetaan historiaa…")).toBeTruthy();

	act(() => {
		getAnswer(0).send({ type: "text", text: "On " });
		getAnswer(0).send({ type: "text", text: "kylmä." });
	});
	expect(screen.getByText("On kylmä.")).toBeTruthy();

	act(() => {
		getAnswer(0).send({ type: "replace", text: "" });
		getAnswer(0).send({ type: "text", text: "Ei ole." });
	});
	await act(async () => {
		getAnswer(0).end();
		await Promise.resolve();
	});
	expect(screen.queryByText("On kylmä.")).toBeNull();
	expect(screen.queryByText("Mietitään…")).toBeNull();

	// The next question has the earlier messages.
	ask("Entä nyt?");
	expect(getAnswer(1).messages).toEqual([
		{ role: "user", text: "Onko kylmä?" },
		{ role: "assistant", text: "Ei ole." },
		{ role: "user", text: "Entä nyt?" }
	]);
});

test("Shift and Enter makes a new line, and empty questions are not sent", async () => {
	await renderView();
	const input = screen.getByLabelText("Kirjoita kysymys");
	fireEvent.change(input, { target: { value: "a" } });
	fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
	fireEvent.change(input, { target: { value: "  " } });
	fireEvent.keyDown(input, { key: "Enter" });

	expect(answers).toHaveLength(0);
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Lähetä" })
			.disabled
	).toBe(true);
});

test("A failed question can be asked again", async () => {
	await renderView();
	ask("Onko kylmä?");
	act(() => {
		getAnswer(0).send({ type: "text", text: "Osa" });
	});
	await act(async () => {
		getAnswer(0).fail(new ChatError("incomplete"));
		await Promise.resolve();
	});
	expect((await screen.findByRole("alert")).textContent).toContain(
		"Vastaus jäi kesken"
	);

	fireEvent.click(screen.getByRole("button", { name: "Yritä uudelleen" }));
	expect(getAnswer(1).messages).toEqual([
		{ role: "user", text: "Onko kylmä?" }
	]);
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.queryByText("Osa")).toBeNull();
});

test("An answer can be stopped and the chat cleared", async () => {
	await renderView();
	ask("Onko kylmä?");
	fireEvent.click(screen.getByRole("button", { name: "Pysäytä" }));
	expect(getAnswer(0).signal.aborted).toBe(true);

	await act(async () => {
		getAnswer(0).fail(new Error("aborted"));
		await Promise.resolve();
	});
	expect(screen.queryByRole("alert")).toBeNull();
	expect(screen.getByText("Onko kylmä?")).toBeTruthy();

	fireEvent.click(screen.getByRole("button", { name: "Tyhjennä" }));
	expect(screen.queryByText("Onko kylmä?")).toBeNull();
});

test("The chat remains between views and is cleared on logout", async () => {
	const { rerender } = await renderView();
	ask("Onko kylmä?");

	rerender(getView(user, false));
	expect(getAnswer(0).signal.aborted).toBe(true);
	rerender(getView(user));
	expect(await screen.findByText("Onko kylmä?")).toBeTruthy();

	rerender(getView(null, false));
	rerender(getView({ ...user, username: "other" }));
	await screen.findByText("Pakastin lämpenee");
	expect(screen.queryByText("Onko kylmä?")).toBeNull();
});

test("Findings open and link to their device", async () => {
	await renderView();
	expect(screen.queryByText("Nousi 5 astetta.")).toBeNull();
	fireEvent.click(screen.getByText("Pakastin lämpenee"));
	expect(screen.getByText("Nousi 5 astetta.")).toBeTruthy();

	await act(() => i18next.changeLanguage("en"));
	expect(screen.getByText("The freezer is warming")).toBeTruthy();
	expect(screen.getByText("Rose by 5 degrees.")).toBeTruthy();

	fireEvent.click(screen.getByText("Pakastin"));
	expect(await screen.findByText("Device route")).toBeTruthy();
});

test("Shows when there are no findings or the check failed", async () => {
	mockGetState.mockResolvedValue({
		...state,
		findings: [],
		lastCheck: { time: Date.now(), failed: true }
	});
	await renderView();

	expect(screen.getByText("Ei havaintoja.")).toBeTruthy();
	expect(screen.getByText("Tarkistus ei onnistunut.")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Tarkista nyt" })).toBeNull();
});

test("Admins can start a check", async () => {
	await renderView(admin);
	mockGetState.mockResolvedValue({
		...state,
		checking: true
	});
	fireEvent.click(screen.getByRole("button", { name: "Tarkista nyt" }));

	expect(await screen.findByText("Tarkistetaan…")).toBeTruthy();
	expect(
		screen.getByRole<HTMLButtonElement>("button", { name: "Tarkista nyt" })
			.disabled
	).toBe(true);
});

test("Tells when analytics has not been set up", async () => {
	mockGetState.mockResolvedValue({
		...state,
		configured: false
	});
	await renderView();

	expect(screen.getByText(/ei ole otettu käyttöön/)).toBeTruthy();
	expect(screen.queryByLabelText("Kirjoita kysymys")).toBeNull();
});

test("Tells when the findings could not be fetched", async () => {
	mockGetState.mockRejectedValue(new Error("offline"));
	await renderView();

	expect(await screen.findByRole("alert")).toBeTruthy();
});

test("A blank answer is not kept or sent", async () => {
	await renderView();
	ask("Onko kylmä?");
	act(() => {
		getAnswer(0).send({ type: "text", text: "\n\n" });
	});
	fireEvent.click(screen.getByRole("button", { name: "Pysäytä" }));
	expect(document.querySelector(".chat-message.assistant")).toBeNull();

	ask("Entä nyt?");
	expect(getAnswer(1).messages).toEqual([
		{ role: "user", text: "Onko kylmä?" },
		{ role: "user", text: "Entä nyt?" }
	]);
});

test("Old messages are left out when the chat is too long to send", async () => {
	await renderView();
	for (const [index, text] of ["a", "b", "c"].entries()) {
		ask(`Kysymys ${text}`);
		await act(async () => {
			getAnswer(index).send({ type: "text", text: text.repeat(24_000) });
			getAnswer(index).end();
			await Promise.resolve();
		});
	}
	ask("Viimeinen");

	expect(getAnswer(3).messages.map(({ text }) => text.slice(0, 9))).toEqual([
		"Kysymys b",
		"b".repeat(9),
		"Kysymys c",
		"c".repeat(9),
		"Viimeinen"
	]);
	expect(screen.getByText("Kysymys a")).toBeTruthy();
});
