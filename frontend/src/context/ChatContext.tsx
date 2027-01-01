import React, { createContext, useContext, useRef, useState } from "react";
import type { ChatMessage } from "../../../shared/api";
import {
	AnalyticsTool,
	ChatErrorCode,
	MAX_CHAT_MESSAGES
} from "../../../shared/constants";
import AnalyticsApi, { ChatError } from "../api/AnalyticsApi";
import { UserContext } from "./UserContext";

// The server accepts requests of 100 kB.
const MAX_SENT_LENGTH = 50_000;

// The newest messages that can be sent, always with the question itself.
function getLatest(messages: ChatMessage[]): ChatMessage[] {
	const latest = messages.slice(-MAX_CHAT_MESSAGES);
	let length = latest.reduce((sum, { text }) => sum + text.length, 0);

	while (latest.length > 1 && length > MAX_SENT_LENGTH) {
		length -= latest.shift()?.text.length ?? 0;
	}

	return latest;
}

interface ChatContextType {
	messages: ChatMessage[];
	answering: boolean;
	// What the AI is reading at the moment.
	tool: AnalyticsTool | null;
	error: ChatErrorCode | null;
	ask: (question: string) => void;
	// Asks the last question again after an error.
	retry: () => void;
	stop: () => void;
	clear: () => void;
}

const ChatContext = createContext<ChatContextType>({} as ChatContextType);

// The chat is kept here, so that it remains when another view is opened. It is
// not saved anywhere.
const ChatContextProvider: React.FC<{ children: React.ReactNode }> = ({
	children
}) => {
	const { user } = useContext(UserContext);
	const username = user?.username;
	const [owner, setOwner] = useState(username);
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [answering, setAnswering] = useState(false);
	const [tool, setTool] = useState<AnalyticsTool | null>(null);
	const [error, setError] = useState<ChatErrorCode | null>(null);
	const controllerRef = useRef<AbortController | null>(null);

	// Logging out clears the chat.
	if (owner !== username) {
		setOwner(username);
		setMessages([]);
		setError(null);
	}

	const stop = () => {
		controllerRef.current?.abort();
		controllerRef.current = null;
		setAnswering(false);
		setTool(null);
	};

	const send = (question: ChatMessage[]) => {
		const controller = new AbortController();
		const isCurrent = () => controllerRef.current === controller;
		let text = "";

		controllerRef.current?.abort();
		controllerRef.current = controller;
		setMessages(question);
		setAnswering(true);
		setError(null);

		AnalyticsApi.ask(getLatest(question), controller.signal, (event) => {
			if (!isCurrent()) {
				return;
			}

			if (event.type === "tool") {
				setTool(event.name);
			} else if (event.type === "text" || event.type === "replace") {
				text = event.type === "text" ? text + event.text : event.text;
				setTool(null);
				setMessages(
					text.trim() === ""
						? question
						: [...question, { role: "assistant", text }]
				);
			}
		})
			.catch((e: unknown) => {
				if (isCurrent()) {
					console.log(e);
					setError(
						e instanceof ChatError ? e.code : ChatErrorCode.Failed
					);
				}
			})
			.finally(() => {
				if (isCurrent()) {
					stop();
				}
			});
	};

	const ask = (question: string) => {
		send([...messages, { role: "user", text: question }]);
	};

	const retry = () => {
		const last = messages.map(({ role }) => role).lastIndexOf("user");
		send(messages.slice(0, last + 1));
	};

	const clear = () => {
		stop();
		setMessages([]);
		setError(null);
	};

	return (
		<ChatContext.Provider
			value={{
				messages,
				answering,
				tool,
				error,
				ask,
				retry,
				stop,
				clear
			}}
		>
			{children}
		</ChatContext.Provider>
	);
};

export { ChatContext, ChatContextProvider };
