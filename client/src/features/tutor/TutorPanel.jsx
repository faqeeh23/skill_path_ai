import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  faArrowUp,
  faPlay,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
import api from "../services/api";
import { Link } from "react-router";
import { useResource } from "../learning/hooks/useResource";
import { ArrowDown, Sparkles } from "lucide-react";
import SafeLessonText, { CopyText } from "./SafeLessonText";

const englishStarters = [
  "Summarize the key points.",
  "Explain a concept with an example.",
  "Give me a practice exercise.",
];

function timestampLabel(source) {
  if (source.timestamp) return source.timestamp;
  const seconds = Math.floor(source.start);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Message({ message, contentVersion, hasVideo, onSeek }) {
  const { t } = useLanguage();
  const fromLearner = message.role === "user";
  const sources =
    message.sources?.filter(
      ({ start }) => Number.isFinite(start) && start >= 0,
    ) ?? [];

  return (
    <article
      className="lesson-tutor-message"
      data-role={fromLearner ? "user" : "assistant"}
      aria-label={fromLearner ? t("You", "أنت") : t("Tutor", "المدرّس")}
    >
      <div className="lesson-tutor-message-inner">
        <div className="tutor-message-heading">
          <strong>{fromLearner ? t("You", "أنت") : t("AI tutor", "المدرّس الذكي")}</strong>
          {!fromLearner && <CopyText text={message.content} label={t("Copy answer", "نسخ الإجابة")} />}
        </div>
        <SafeLessonText text={message.content} />
        {sources.length > 0 && (
          <div className="lesson-tutor-sources">
            <span>{t("Video references", "مواضع في الفيديو")}</span>
            <ul>
              {sources.map((source, index) => {
                const older =
                  Number(source.content_version) !== Number(contentVersion);
                const label = timestampLabel(source);
                const reason = older
                  ? t("older lesson version", "إصدار سابق من الدرس")
                  : !hasVideo
                    ? t("video unavailable", "الفيديو غير متاح")
                    : "";
                return (
                  <li key={source.source_id ?? index}>
                    {reason ? (
                      <span
                        className="lesson-tutor-citation"
                        data-unavailable="true"
                        title={reason}
                      >
                        {label} ({reason})
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="lesson-tutor-citation"
                        aria-label={t(`Play lesson from ${label}`, `تشغيل الدرس من ${label}`)}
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

function sendError(failure, t) {
  const { status, data } = failure.response ?? {};
  if (status === 429) {
    return data?.message === "Daily tutor limit reached."
      ? t("You’ve reached today’s tutor limit. Come back tomorrow.", "استهلكت حصّة أسئلتك لهذا اليوم. عُد غدًا.")
      : t("The tutor is handling another request or too many requests. Wait a moment and retry.", "المدرّس مشغول حاليًا. انتظر قليلًا ثم أعد المحاولة.");
  }
  if (status === 409)
    return t("The lesson has changed. Reload it and try again.", "تغيّر الدرس. أعد تحميله وحاول مجددًا.");
  if (status === 401 || status === 419)
    return t("Your session expired. Sign in again to continue.", "انتهت جلستك. سجّل الدخول للمتابعة.");
  return t("The tutor couldn’t answer right now. You can retry or edit your question.", "تعذّر الرد الآن. يمكنك إعادة المحاولة أو تعديل السؤال.");
}

export default function TutorPanel({
  lessonId,
  contentVersion,
  hasVideo,
  onSeek,
  canAsk = true,
}) {
  const { t } = useLanguage();
  const starters = t(englishStarters, ["لخّص النقاط الرئيسية.", "اشرح مفهومًا بمثال.", "اقترح تمرينًا عمليًا."]);
  const billing = useResource("/api/billing/usage", 30000);
  const url = `/api/student/lessons/${lessonId}/tutor/messages`;
  const [messages, setMessages] = useState([]);
  const [historyState, setHistoryState] = useState("loading");
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [question, setQuestion] = useState("");
  const [delivery, setDelivery] = useState(null);
  const history = useRef(null);
  const thread = useRef(null);
  const newAnswer = useRef(false);
  const composer = useRef(null);
  const stickToBottom = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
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

  useEffect(() => {
    const viewport = history.current;
    const observer = new ResizeObserver(() => {
      if (stickToBottom.current) viewport.scrollTop = viewport.scrollHeight;
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const viewport = history.current;
    if (viewport && stickToBottom.current) {
      const reply = thread.current?.lastElementChild;
      if (newAnswer.current && reply && reply.offsetHeight > viewport.clientHeight && viewport.clientHeight > 0) {
        viewport.scrollTop += reply.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 8;
      } else {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
    newAnswer.current = false;
  }, [messages, delivery, historyState]);

  async function send(text) {
    if (!ready || !text || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const id = `local-${++requestNumber.current}`;
    stickToBottom.current = true;
    setShowLatest(false);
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
      newAnswer.current = true;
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
          error: sendError(failure, t),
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
        <span className="tutor-mark"><Sparkles size={19} aria-hidden="true" /></span>
        <div>
          <h2 id="lesson-tutor-heading">{t("AI lesson tutor", "مدرّس الدرس الذكي")}</h2>
          {billing.data?.enabled && <p title={`Resets ${new Date(billing.data.usage.resets_at).toLocaleString()}`}>
            {billing.data.usage.remaining} {billing.data.usage.remaining === 1 ? "question" : "questions"} left today
          </p>}
        </div>
        {showLatest && <button type="button" className="tutor-latest" onClick={() => {
          stickToBottom.current = true;
          history.current.scrollTop = history.current.scrollHeight;
          history.current.focus({ preventScroll: true });
          setShowLatest(false);
        }}><ArrowDown size={15} aria-hidden="true" /> Latest</button>}
      </header>
      <div
        className="lesson-tutor-history"
        ref={history}
        role="region"
        aria-label={t("Conversation history", "سجل المحادثة")}
        tabIndex={0}
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          stickToBottom.current = scrollHeight - scrollTop - clientHeight < 48;
          setShowLatest(!stickToBottom.current);
        }}
      >
        {historyState === "loading" && (
          <div className="lesson-tutor-empty" role="status">
            {t("Loading conversation…", "جارٍ تحميل المحادثة…")}
          </div>
        )}
        {historyState === "failed" && (
          <div className="lesson-tutor-empty">
            <p role="alert">{t("Couldn’t load the conversation.", "تعذّر تحميل المحادثة.")}</p>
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
              {t("The tutor will be available when this lesson finishes processing.", "سيتاح المدرّس بعد اكتمال معالجة الدرس.")}
            </p>
          </div>
        )}
        {ready && !messages.length && !delivery && (
          <div className="lesson-tutor-empty">
            <strong>{t("What would you like to understand?", "ما الذي تودّ فهمه؟")}</strong>
            <p>{t("Ask about this lesson or try a suggestion.", "اسأل عن الدرس أو اختر سؤالًا مقترحًا.")}</p>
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
          ref={thread}
          role="log"
          aria-label={t("Lesson messages", "رسائل الدرس")}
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
            <span aria-hidden="true"><i /><i /><i /></span> {t("Preparing an answer…", "جارٍ إعداد الرد…")}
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
                <Icon icon={faRotateRight} /> {t("Retry", "إعادة المحاولة")}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={editFailedQuestion}
              >
                {t("Edit question", "تعديل السؤال")}
              </button>
            </div>
          </div>
        )}
      </div>
      <form
        className="lesson-tutor-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSend) return;
          composer.current?.focus();
          void send(question.trim());
        }}
      >
        {historyState === "loaded" && Boolean(contentVersion) && !ready && (
          <p className="tutor-access">
            {t("Check lesson access and your tutor allowance.", "تحقّق من صلاحية الوصول إلى الدرس وحصّة أسئلتك.")}{" "}
            <Link to="/dashboard/billing">{t("Usage and billing", "الاستخدام والفواتير")}</Link>
          </p>
        )}
        <label className="sr-only" htmlFor="lesson-tutor-question">{t("Your question", "سؤالك")}</label>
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
            placeholder={t("Ask about the video…", "اسأل عن الفيديو…")}
          />
          <button
            type="submit"
            className="btn btn-primary lesson-tutor-send"
            disabled={!canSend}
            aria-label={t("Send question", "إرسال السؤال")}
          >
            <Icon icon={faArrowUp} />
          </button>
        </div>
        <div className="lesson-tutor-compose-meta">
          <span>{t("Enter to send · Shift + Enter for a new line", "اضغط Enter للإرسال وShift + Enter لسطر جديد")}</span>
          {question.length >= 1800 && <span>{question.length}/2000</span>}
        </div>
      </form>
    </aside>
  );
}
