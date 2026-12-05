import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  faArrowUp,
  faComments,
  faPlay,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
import api from "../services/api";
import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
import SafeLessonText from "./SafeLessonText";

const starters = [
  "Summarize the key points.",
  "Explain a concept with an example.",
  "Give me a practice exercise.",
];

function timestampLabel(source) {
  if (source.timestamp) return source.timestamp;
  const seconds = Math.floor(source.start);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function Message({ message, contentVersion, hasVideo, onSeek }) {
  const fromLearner = message.role === "user";
  const sources =
    message.sources?.filter(
      ({ start }) => Number.isFinite(start) && start >= 0,
    ) ?? [];

  return (
    <article
      className="lesson-tutor-message"
      data-role={fromLearner ? "user" : "assistant"}
      aria-label={fromLearner ? "You" : "Tutor"}
    >
      <div className="lesson-tutor-message-inner">
        <strong>{fromLearner ? "You" : "Tutor"}</strong>
        <SafeLessonText text={message.content} />
        {sources.length > 0 && (
          <div className="lesson-tutor-sources">
            <span>Lesson sources</span>
            <ul>
              {sources.map((source, index) => {
                const older =
                  Number(source.content_version) !== Number(contentVersion);
                const label = timestampLabel(source);
                const reason = older
                  ? "older lesson version"
                  : !hasVideo
                    ? "video unavailable"
                    : "";
                return (
                  <li key={source.source_id ?? index}>
                    {reason ? (
                      <span>
                        <span
                          className="lesson-tutor-citation"
                          data-unavailable="true"
                          title={reason}
                          aria-label={`${label}, ${reason}`}
                        >
                          {label} ({reason})
                        </span>
                        {!older && (
                          <a href="#lesson-transcript">Read transcript</a>
                        )}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="lesson-tutor-citation"
                        aria-label={`Play lesson from ${label}`}
                        onClick={() => onSeek(source.start)}
                      >
                        <Icon icon={faPlay} /> {label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

function sendError(failure) {
  const { status, data } = failure.response ?? {};
  if (status === 429) {
    return data?.message === "Daily tutor limit reached."
      ? "You’ve reached today’s tutor limit. Come back tomorrow."
      : "The tutor is handling another request or too many requests. Wait a moment and retry.";
  }
  if (status === 409)
    return data?.message ?? "The lesson has changed. Reload it and try again.";
  if (status === 401 || status === 419)
    return "Your session expired. Sign in again to continue.";
  return "The tutor couldn’t answer right now. You can retry or edit your question.";
}

export default function TutorPanel({
  lessonId,
  contentVersion,
  hasVideo,
  onSeek,
  canAsk = true,
}) {
  const billing = useResource("/api/billing/usage", 30000);
  const url = `/api/student/lessons/${lessonId}/tutor/messages`;
  const [messages, setMessages] = useState([]);
  const [historyState, setHistoryState] = useState("loading");
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [question, setQuestion] = useState("");
  const [delivery, setDelivery] = useState(null);
  const history = useRef(null);
  const composer = useRef(null);
  const stickToBottom = useRef(true);
  const activeRequest = useRef(null);
  const requestNumber = useRef(0);
  const busy = delivery?.status === "sending";
  const ready =
    Boolean(contentVersion) &&
    historyState === "loaded" &&
    canAsk &&
    (billing.data?.features.ai_tutor ?? true) &&
    (billing.data?.usage.remaining ?? 1) > 0;
  const canSend = ready && !busy && Boolean(question.trim());
  const visibleMessages = delivery
    ? [
        ...messages,
        { id: delivery.id, role: "user", content: delivery.question },
      ]
    : messages;

  useEffect(() => {
    const controller = new AbortController();
    api
      .get(url, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setMessages(data.messages);
        setHistoryState("loaded");
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistoryState("failed");
      });
    return () => controller.abort();
  }, [url, historyAttempt]);

  useEffect(() => () => activeRequest.current?.abort(), []);

  useLayoutEffect(() => {
    if (history.current && stickToBottom.current) {
      history.current.scrollTop = history.current.scrollHeight;
    }
  }, [messages, delivery, historyState]);

  async function send(text) {
    if (!ready || !text || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const id = `local-${++requestNumber.current}`;
    stickToBottom.current = true;
    setQuestion("");
    setDelivery({ id, question: text, status: "sending" });

    try {
      const { data } = await api.post(
        url,
        { question: text },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      billing.refresh();
      setMessages((previous) => [
        ...previous,
        { id, role: "user", content: text },
        {
          id: `${id}-answer`,
          role: "assistant",
          content: data.answer,
          sources: data.sources,
        },
      ]);
      setDelivery(null);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setDelivery({
          id,
          question: text,
          status: "failed",
          error: sendError(failure),
        });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  function editFailedQuestion() {
    setQuestion(delivery.question);
    setDelivery(null);
    composer.current?.focus();
  }

  return (
    <aside
      className="lesson-tutor"
      id="lesson-tutor"
      tabIndex={-1}
      aria-labelledby="lesson-tutor-heading"
    >
      <header className="lesson-tutor-header">
        <span className="lesson-tutor-icon">
          <Icon icon={faComments} />
        </span>
        <div>
          <h2 id="lesson-tutor-heading">Lesson tutor</h2>
          <p>Ask a question about this lesson.</p>
        </div>
      </header>
      <div
        className="lesson-tutor-history"
        ref={history}
        role="region"
        aria-label="Conversation history"
        tabIndex={0}
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          stickToBottom.current = scrollHeight - scrollTop - clientHeight < 48;
        }}
      >
        {historyState === "loading" && (
          <div className="lesson-tutor-empty" role="status">
            Loading conversation…
          </div>
        )}
        {historyState === "failed" && (
          <div className="lesson-tutor-empty">
            <p role="alert">Couldn’t load the conversation.</p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setHistoryState("loading");
                setHistoryAttempt((attempt) => attempt + 1);
              }}
            >
              Retry history
            </button>
          </div>
        )}
        {historyState === "loaded" && !contentVersion && (
          <div className="lesson-tutor-empty">
            <p>
              The tutor will be available when this lesson finishes processing.
            </p>
          </div>
        )}
        {ready && !messages.length && !delivery && (
          <div className="lesson-tutor-empty">
            <p>Start with a question or choose a prompt.</p>
            <div className="lesson-tutor-prompts">
              {starters.map((prompt) => (
                <button
                  type="button"
                  key={prompt}
                  onClick={() => {
                    setQuestion(prompt);
                    composer.current?.focus();
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
        <div
          className="lesson-tutor-thread"
          role="log"
          aria-label="Lesson messages"
        >
          {visibleMessages.map((message) => (
            <Message
              key={message.id}
              message={message}
              contentVersion={contentVersion}
              hasVideo={hasVideo}
              onSeek={onSeek}
            />
          ))}
        </div>
        {busy && (
          <p className="lesson-tutor-pending" role="status">
            Preparing an answer…
          </p>
        )}
        {delivery?.status === "failed" && (
          <div className="lesson-tutor-retry">
            <p role="alert">{delivery.error}</p>
            <div>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  composer.current?.focus();
                  void send(delivery.question);
                }}
              >
                <Icon icon={faRotateRight} /> Retry
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={editFailedQuestion}
              >
                Edit question
              </button>
            </div>
          </div>
        )}
      </div>
      {!ready && (
        <p>
          Check lesson access and your tutor allowance.{" "}
          <Link to="/dashboard/billing">Usage and billing</Link>
        </p>
      )}
      {billing.data && (
        <p>
          {billing.data.usage.remaining} tutor requests remain today. Resets{" "}
          {new Date(billing.data.usage.resets_at).toLocaleString()}.
        </p>
      )}
      <form
        className="lesson-tutor-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSend) return;
          composer.current?.focus();
          void send(question.trim());
        }}
      >
        <label htmlFor="lesson-tutor-question">Your question</label>
        <div className="lesson-tutor-compose">
          <textarea
            id="lesson-tutor-question"
            ref={composer}
            rows={2}
            dir="auto"
            required
            maxLength={2000}
            value={question}
            readOnly={!ready || busy}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key !== "Enter" ||
                event.shiftKey ||
                event.nativeEvent.isComposing
              )
                return;
              if (canSend) event.currentTarget.form.requestSubmit();
              event.preventDefault();
            }}
            placeholder="Ask about the video…"
          />
          <button
            type="submit"
            className="btn btn-primary lesson-tutor-send"
            disabled={!canSend}
            aria-label="Send question"
          >
            <Icon icon={faArrowUp} />
          </button>
        </div>
        <div className="lesson-tutor-compose-meta">
          <span>Enter to send · Shift + Enter for a new line</span>
          {question.length >= 1800 && <span>{question.length}/2000</span>}
        </div>
      </form>
    </aside>
  );
}
