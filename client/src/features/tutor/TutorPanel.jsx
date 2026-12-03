import { useEffect, useState } from "react";
import api from "../services/api";

export default function TutorPanel({ lessonId, contentVersion, onSeek }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(`/api/student/lessons/${lessonId}/tutor/messages`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setMessages(data.messages);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Unable to load the conversation.");
      });
    return () => controller.abort();
  }, [lessonId]);
  async function send(event) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(
        `/api/student/lessons/${lessonId}/tutor/messages`,
        { question: question.trim() },
      );
      setMessages((previous) => [
        ...previous,
        { id: crypto.randomUUID(), role: "user", content: question },
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.answer,
          sources: data.sources,
        },
      ]);
      setQuestion("");
    } catch (failure) {
      setError(
        failure.response?.data?.message ??
          "The tutor is unavailable. Your question has been kept for retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="sp-panel sp-tutor">
      <h2>Lesson tutor</h2>
      <div role="log" aria-live="polite" aria-label="Lesson conversation">
        {messages.map((message) => (
          <article key={message.id} className={`sp-message ${message.role}`}>
            <strong>{message.role === "user" ? "You" : "Tutor"}</strong>
            <p style={{ whiteSpace: "pre-wrap" }}>{message.content}</p>
            {message.sources?.map((source) => (
              <button
                type="button"
                className="btn btn-outline"
                key={source.source_id}
                disabled={
                  Number(source.content_version) !== Number(contentVersion)
                }
                title={
                  Number(source.content_version) !== Number(contentVersion)
                    ? "This citation refers to an older lesson version."
                    : "Jump to the cited video segment"
                }
                onClick={() => onSeek(source.start)}
              >
                {source.timestamp ?? `${Math.floor(source.start ?? 0)}s`}
              </button>
            ))}
          </article>
        ))}
      </div>
      {busy && <p role="status">Preparing an answer…</p>}
      {error && <p role="alert">{error}</p>}
      <form onSubmit={send} className="sp-form">
        <label>
          Ask about this lesson
          <textarea
            required
            maxLength={2000}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button className="btn btn-primary" disabled={busy || !question.trim()}>
          Send question
        </button>
      </form>
    </aside>
  );
}
