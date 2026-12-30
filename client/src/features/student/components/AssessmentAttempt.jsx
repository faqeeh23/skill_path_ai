import { useLanguage } from "../../../hooks/useLanguage.js";
import { ProgressTrack } from "../../../components/ui/WorkspacePrimitives";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { faArrowLeft, faArrowRight, faCheck, faClock } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Icon, Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import AssessmentResults from "./AssessmentResults";
import { resumeQuestion } from "../resumeQuestion";

function focusQuestion(target) {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "nearest" });
}

function QuestionText({ text }) {
  return text.split(/(`[^`\n]+`)/g).map((part, index) =>
    index % 2 ? <code key={index} dir="ltr">{part.slice(1, -1)}</code> : part,
  );
}

export function AnswerReview({ questions, answers, unanswered, disabled, openQuestion }) {
  const { t } = useLanguage();
  return (
    <div className="assessment-review">
      <h2 ref={focusQuestion} tabIndex={-1} id="assessment-question-heading">{t("Review your answers", "راجع إجاباتك")}</h2>
      {unanswered.length ? (
        <p>{unanswered.length} {unanswered.length === 1 ? t("question is", "سؤال") : t("questions are", "أسئلة")} {t("unanswered.", "دون إجابة.")}
          {" "}<button type="button" className="btn btn-outline" disabled={disabled} onClick={() => openQuestion(unanswered[0])}>
            {t("Go to first unanswered", "الانتقال إلى أول سؤال دون إجابة")}
          </button>
        </p>
      ) : <p>{t("You’ve answered every question. You can still change your answers before submitting.", "أجبت عن كل الأسئلة. ما زال بإمكانك تعديل إجاباتك قبل التسليم.")}</p>}
      <ol>
        {questions.map((item, position) => {
          const selected = item.options.find((option) => option.id === answers[item.id]);
          return (
            <li key={item.id}>
              <div>
                <strong dir="auto">{position + 1}. <QuestionText text={item.text} /></strong>
                <p dir="auto">{selected ? <QuestionText text={selected.text} /> : <strong>{t("Unanswered", "دون إجابة")}</strong>}</p>
              </div>
              <button type="button" className="btn btn-outline" disabled={disabled}
                aria-label={`${selected ? t("Change answer to", "تعديل إجابة") : t("Answer", "إجابة")} ${t("question", "السؤال")} ${position + 1}`}
                onClick={() => openQuestion(position)}>
                {selected ? t("Change", "تعديل") : t("Answer", "إجابة")}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function AssessmentAttempt({ initial, onBack }) {
  const { t } = useLanguage();
  const [answers, setAnswers] = useState(initial.draft_answers ?? {});
  const [index, setIndex] = useState(() => {
    let saved;
    try { saved = localStorage.getItem(`skillpath:attempt:${initial.id}:question`); }
    catch { /* Storage is optional. */ }
    return resumeQuestion(initial, saved);
  });
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [saveState, setSaveState] = useState(
    Object.values(initial.draft_answers ?? {}).some((answer) => answer != null)
      ? "Saved answers loaded" : "Answers save automatically",
  );
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [result, setResult] = useState(initial.result);
  const writes = useRef(Promise.resolve());
  const saveSequence = useRef(0);
  const revision = useRef(Number(initial.draft_revision));
  const [deadline] = useState(
    () =>
      Date.now() +
      Math.max(
        0,
        Date.parse(initial.expires_at) - Date.parse(initial.server_now),
      ),
  );
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const question = initial.questions[index];
  const unanswered = initial.questions.flatMap((item, position) =>
    answers[item.id] == null ? [position] : [],
  );
  const answered = initial.questions.length - unanswered.length;
  const isLast = index === initial.questions.length - 1;
  const waiting = busy || leaving || conflict;
  useEffect(() => {
    const key = `skillpath:attempt:${initial.id}:question`;
    try {
      if (result || initial.submitted_at) localStorage.removeItem(key);
      else if (question) localStorage.setItem(key, String(question.id));
    } catch { /* Saved answers still determine the next question. */ }
  }, [initial.id, initial.submitted_at, question, result]);
  useEffect(() => {
    if (result || initial.submitted_at) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [result, initial.submitted_at]);
  useEffect(() => {
    if (remaining > 0 || result || initial.submitted_at) return;
    const controller = new AbortController();
    async function finish() {
      try {
        const { data } = await api.get(
          `/api/student/assessment-attempts/${initial.id}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted && data.result) setResult(data.result);
      } catch {
        if (!controller.signal.aborted)
          setError(
            t("Time ended. Reconnect or refresh to retrieve the server outcome. Your saved answers are retained.", "انتهى الوقت. أعد الاتصال أو حدّث الصفحة لعرض النتيجة. إجاباتك المحفوظة ما زالت متاحة."),
          );
      }
    }
    void finish();
    const poll = setInterval(finish, 3000);
    return () => {
      controller.abort();
      clearInterval(poll);
    };
  }, [remaining, result, initial.id, initial.submitted_at, t]);
  function persist(next) {
    const sequence = ++saveSequence.current;
    setSaveState("Saving answers…");
    setError("");
    writes.current = writes.current
      .catch(() => {})
      .then(async () => {
        await getCsrfCookie();
        const { data } = await api.put(
          `/api/student/assessment-attempts/${initial.id}/draft`,
          { answers: next, revision: revision.current },
        );
        revision.current = data.revision;
        if (sequence === saveSequence.current) setSaveState("All changes saved");
      })
      .catch((failure) => {
        if (sequence === saveSequence.current) {
          setSaveState("Answers not saved");
          if (failure.response?.status === 409) setConflict(true);
          else setError(t("Reconnect and retry saving before the deadline.", "أعد الاتصال وحاول حفظ الإجابات قبل انتهاء الوقت."));
        }
        throw failure;
      });
    writes.current.catch(() => {});
  }
  function openQuestion(position) {
    setIndex(position);
    setReviewing(false);
  }
  async function leave() {
    setLeaving(true);
    try {
      await writes.current;
      onBack();
    } catch {
      setError(t("Your latest answers haven’t been saved. Retry saving before leaving.", "لم تُحفظ آخر إجاباتك. أعد محاولة الحفظ قبل المغادرة."));
      setLeaving(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      await writes.current.catch(() => {});
      await getCsrfCookie();
      const { data } = await api.post(
        `/api/student/assessment-attempts/${initial.id}/submit`,
        { answers, revision: revision.current },
      );
      setResult(data);
      setConfirm(false);
    } catch (failure) {
      setConfirm(false);
      if (failure.response?.status === 409) setConflict(true);
      else setError(failure.response?.status === 429
        ? t("Too many requests. Wait a moment and submit again.", "طلبات كثيرة. انتظر قليلًا ثم أعد التسليم.")
        : t("Unable to submit. Your answers remain here for retry.", "تعذّر التسليم. يمكنك إعادة المحاولة بإجاباتك الحالية."));
    } finally {
      setBusy(false);
    }
  }
  if (result) return <AssessmentResults result={result} onBack={onBack} attempt={initial} />;
  if (initial.submitted_at)
    return (
      <section className="learning-section">
        <h2>{t("Quiz submitted", "تم تسليم الاختبار")}</h2>
        <p>{t("The score for this older quiz is unavailable. You can still view your current skill levels.", "درجة هذا الاختبار القديم غير متاحة. ما زال بإمكانك عرض مستويات مهاراتك الحالية.")}</p>
        <Link to="/dashboard/skills">{t("View skills", "عرض المهارات")}</Link>
        <button className="btn btn-outline" onClick={onBack}>
          {t("Back to quizzes", "العودة إلى الاختبارات")}
        </button>
      </section>
    );
  return (
    <div className="learner-workspace assessment-attempt">
      <header className="assessment-attempt-heading">
        <p>{initial.purpose === "placement" ? t("Placement quiz", "اختبار تحديد المستوى") : t("Skill quiz", "اختبار مهارة")}</p>
        <h1>{initial.title}</h1>
      </header>
      <div className="assessment-attempt-layout">
        <section className="assessment-question" aria-labelledby="assessment-question-heading">
          <div className="assessment-question-status">
            <span>{reviewing ? t("Before you submit", "قبل التسليم") : t(`Question ${index + 1} of ${initial.questions.length}`, `السؤال ${index + 1} من ${initial.questions.length}`)}</span>
            <span role="status" data-error={saveState === "Answers not saved"}>
              {saveState === "All changes saved" && <Icon icon={faCheck} />} {t(saveState, {
                "Saved answers loaded": "حُمّلت الإجابات المحفوظة",
                "Answers save automatically": "تُحفظ الإجابات تلقائيًا",
                "Saving answers…": "جارٍ حفظ الإجابات…",
                "All changes saved": "حُفظت جميع التغييرات",
                "Answers not saved": "لم تُحفظ الإجابات",
              }[saveState])}
            </span>
          </div>
          {!reviewing && <ProgressTrack label={t("Question position", "موضع السؤال")} value={index + 1} max={initial.questions.length} />}
          {reviewing ? <AnswerReview questions={initial.questions} answers={answers} unanswered={unanswered}
            disabled={waiting || remaining === 0} openQuestion={openQuestion} /> : <>
            <h2 key={question?.id} ref={focusQuestion} tabIndex={-1} id="assessment-question-heading" dir="auto">
              {question && <QuestionText text={question.text} />}
            </h2>
          <fieldset className="assessment-options" disabled={waiting || remaining === 0}>
            <legend>{t("Choose one answer", "اختر إجابة واحدة")}</legend>
            {question?.options.map((option) => (
              <label className="assessment-option" key={option.id}>
                <input
                  type="radio"
                  name={`question-${question.id}`}
                  checked={answers[question.id] === option.id}
                  onChange={() => {
                    const next = { ...answers, [question.id]: option.id };
                    setAnswers(next);
                    persist(next);
                  }}
                />
                <span dir="auto"><QuestionText text={option.text} /></span>
              </label>
            ))}
          </fieldset>
          </>}
          <Notice error>{error}</Notice>
          {conflict && <>
            <Notice error>{t("This attempt changed. Reload to see the latest saved answers. Unsaved changes here will be lost.", "تغيّرت المحاولة. أعد التحميل لعرض آخر إجابات محفوظة. ستفقد التغييرات غير المحفوظة هنا.")}</Notice>
            <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>
              {t("Reload saved attempt", "إعادة تحميل المحاولة المحفوظة")}
            </button>
          </>}
          {!conflict && saveState === "Answers not saved" && remaining > 0 && (
            <button type="button" className="btn btn-outline" disabled={waiting} onClick={() => persist(answers)}>
              {t("Retry saving", "إعادة محاولة الحفظ")}
            </button>
          )}
          <div className="assessment-question-actions">
            <button
              type="button" className="btn btn-outline"
              disabled={waiting || (!reviewing && index === 0)}
              onClick={() => openQuestion(reviewing ? index : index - 1)}
            >
              <Icon icon={faArrowLeft} /> {reviewing ? t("Back to questions", "العودة إلى الأسئلة") : t("Previous", "السابق")}
            </button>
            {!reviewing && !isLast && <button type="button" className="btn btn-ghost" disabled={waiting || remaining === 0} onClick={() => setReviewing(true)}>{t("Review answers", "مراجعة الإجابات")}</button>}
            <button
              type="button" className="btn btn-primary"
              disabled={waiting || remaining === 0}
              onClick={() => reviewing ? setConfirm(true) : isLast ? setReviewing(true) : openQuestion(index + 1)}
            >
              {reviewing ? t("Submit quiz", "تسليم الاختبار") : isLast ? t("Review answers", "مراجعة الإجابات") : <>{answers[question?.id] == null ? t("Skip for now", "تخطّ الآن") : t("Next question", "السؤال التالي")} <Icon icon={faArrowRight} /></>}
            </button>
          </div>
        </section>
        <aside className="assessment-attempt-sidebar" aria-label={t("Attempt progress", "تقدّم المحاولة")}>
          <div className="assessment-clock" data-low={remaining > 0 && remaining <= 60} data-ended={remaining === 0}>
          <span><Icon icon={faClock} /> {t("Time remaining", "الوقت المتبقي")}</span>
          <p
            className="assessment-countdown" dir="ltr"
            role="timer"
            aria-label={t("Time remaining", "الوقت المتبقي")}
          >
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          {remaining === 0 && (
            <p role="status">{t("Time’s up. Loading your result…", "انتهى الوقت. جارٍ تحميل النتيجة…")}</p>
          )}
          </div>
          <div className="assessment-navigator">
          <h2>{t("Question progress", "التقدّم في الأسئلة")}</h2>
          <p>{answered} {t("of", "من")} {initial.questions.length} {t("answered", "تمت الإجابة عنها")}</p>
          <ProgressTrack label={t("Questions answered", "الأسئلة المجاب عنها")} value={answered} max={initial.questions.length || 1} />
          <nav className="assessment-question-nav" aria-label={t("Jump to question", "انتقل إلى السؤال")}>
            {initial.questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                aria-current={!reviewing && i === index ? "step" : undefined}
                aria-label={`${t("Question", "السؤال")} ${i + 1}${answers[q.id] != null ? t(", answered", "، تمت الإجابة") : t(", unanswered", "، دون إجابة")}`}
                data-answered={answers[q.id] != null}
                disabled={waiting}
                onClick={() => openQuestion(i)}
              >
                {i + 1}
                {answers[q.id] != null && <Icon icon={faCheck} />}
              </button>
            ))}
          </nav>
          <button type="button" className="btn btn-outline" disabled={waiting} onClick={leave} aria-describedby="quiz-leave-note">
            {leaving ? t("Saving before leaving…", "جارٍ الحفظ قبل المغادرة…") : t("Save and exit quiz", "حفظ الاختبار والخروج")}
          </button>
          <p className="assessment-timer-note" id="quiz-leave-note">{t("The timer keeps running if you leave. When time ends, your saved answers are submitted and this attempt counts toward your limit.", "يستمر المؤقت عند المغادرة. عند انتهاء الوقت تُسلّم إجاباتك المحفوظة وتُحسب هذه المحاولة ضمن الحد المتاح.")}</p>
          </div>
        </aside>
      </div>
      {confirm && remaining > 0 && (
        <Confirm
          title={t("Submit your quiz?", "هل تريد تسليم الاختبار؟")}
          label={t("Submit answers", "تسليم الإجابات")}
          busy={busy}
          onConfirm={submit}
          onCancel={() => setConfirm(false)}
        >
          {busy && <div className="assessment-submitting" role="status">
            <span className="orb" aria-hidden="true" /> {t("Submitting your answers…", "جارٍ تسليم إجاباتك…")}
          </div>}
          <p>{t("You answered", "أجبت عن")} {answered} {t("of", "من")} {initial.questions.length} {t("questions.", "أسئلة.")} {unanswered.length > 0 && t("Unanswered questions count as incorrect.", "تُحسب الأسئلة دون إجابة ضمن الأخطاء.") + " "}{t("You can’t change your answers after submitting.", "لا يمكنك تغيير إجاباتك بعد التسليم.")}</p>
        </Confirm>
      )}
    </div>
  );
}
