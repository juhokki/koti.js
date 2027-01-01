import {
	type KeyboardEvent,
	useContext,
	useEffect,
	useRef,
	useState
} from "react";
import { useTranslation } from "react-i18next";
import ForumIcon from "@mui/icons-material/Forum";
import { MAX_CHAT_MESSAGE_LENGTH } from "../../../../shared/constants";
import { ChatContext } from "../../context/ChatContext";

// Messages are scrolled to the end only when the user has not scrolled up.
const SCROLL_MARGIN_PX = 40;

export default function Chat() {
	const { t } = useTranslation();
	const { messages, answering, tool, error, ask, retry, stop, clear } =
		useContext(ChatContext);
	const [question, setQuestion] = useState("");
	const listRef = useRef<HTMLDivElement>(null);
	const atEndRef = useRef(true);
	const stopRef = useRef(stop);
	const canSend = question.trim() !== "" && !answering;

	useEffect(() => {
		stopRef.current = stop;
	}, [stop]);

	// Nobody is waiting for the answer after leaving the view.
	useEffect(
		() => () => {
			stopRef.current();
		},
		[]
	);

	useEffect(() => {
		const list = listRef.current;

		if (list && atEndRef.current) {
			list.scrollTop = list.scrollHeight;
		}
	}, [messages, answering, tool, error]);

	const send = () => {
		if (canSend) {
			atEndRef.current = true;
			ask(question.trim());
			setQuestion("");
		}
	};

	const onKeyDown = (event: KeyboardEvent) => {
		if (
			event.key === "Enter" &&
			!event.shiftKey &&
			!event.nativeEvent.isComposing
		) {
			event.preventDefault();
			send();
		}
	};

	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<ForumIcon />
				<span>{t("analytics.chat")}</span>
			</h3>
			<div
				ref={listRef}
				className="chat-messages"
				role="log"
				aria-label={t("analytics.messages")}
				onScroll={({ currentTarget: list }) => {
					atEndRef.current =
						list.scrollHeight - list.scrollTop - list.clientHeight <
						SCROLL_MARGIN_PX;
				}}
			>
				{messages.length === 0 && (
					<div className="centered">{t("analytics.chatEmpty")}</div>
				)}
				{messages.map(({ role, text }, index) => (
					<div key={index} className={`chat-message ${role}`}>
						{text}
					</div>
				))}
				{answering && (
					<div className="chat-status" role="status">
						{tool
							? t(`analytics.tools.${tool}`)
							: t("analytics.answering")}
					</div>
				)}
			</div>
			{error && (
				<div role="alert" className="message error">
					<div>{t(`analytics.errors.${error}`)}</div>
					<button onClick={retry} className="margin-top">
						{t("analytics.retry")}
					</button>
				</div>
			)}
			<div className="chat-question">
				<textarea
					rows={2}
					value={question}
					maxLength={MAX_CHAT_MESSAGE_LENGTH}
					aria-label={t("analytics.question")}
					placeholder={t("analytics.question")}
					onChange={(event) => {
						setQuestion(event.target.value);
					}}
					onKeyDown={onKeyDown}
				/>
			</div>
			<div className="buttons">
				{messages.length > 0 && (
					<button onClick={clear}>{t("analytics.clear")}</button>
				)}
				{answering ? (
					<button onClick={stop}>{t("analytics.stop")}</button>
				) : (
					<button onClick={send} disabled={!canSend}>
						{t("analytics.send")}
					</button>
				)}
			</div>
		</div>
	);
}
