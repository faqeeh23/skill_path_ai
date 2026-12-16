import { AnimatePresence, motion, useIsPresent } from "motion/react";
import useReducedMotion from "../../../hooks/useReducedMotion";
import { ProgressTrack } from "../../../components/ui/WorkspacePrimitives";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { faArrowLeft, faArrowRight, faCheck, faClock } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Icon, Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";
import AssessmentResults from "./AssessmentResults";

function focusQuestion(target) {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "nearest" });
}

function QuestionText({ text }) {
  return text.split(/(`[^`\n]+`)/g).map((part, index) =>
    index % 2 ? <code key={index} dir="ltr">{part.slice(1, -1)}</code> : part,
  );
}
// An outgoing question stays mounted for its exit animation. Keep it out of
// the tab order and prevent late answer changes as the next question opens.
function QuestionSlide({ children }) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  return (
    <motion.div inert={!present}
      initial={reduced ? false : { opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? undefined : { opacity: 0, x: -15 }}
      transition={{ duration: reduced ? 0 : 0.18 }}>
      {children}
    </motion.div>
  );
}

export default function AssessmentAttempt({ initial, onBack }) {
  const [answers, setAnswers] = useState(initial.draft_answers ?? {});
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [saveState, setSaveState] = useState("Saved answers loaded");
  const [error, setError] = useState("");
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
  const waiting = busy || leaving;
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
            "Time ended. Reconnect or refresh to retrieve the server outcome. Your saved answers are retained.",
          );
      }
    }
    void finish();
    const poll = setInterval(finish, 3000);
    return () => {
      controller.abort();
      clearInterval(poll);
    };
  }, [remaining, result, initial.id, initial.submitted_at]);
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
          setError(failure.response?.data?.message ?? "Reconnect and retry saving before the deadline.");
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
      setError("Your latest answers haven’t been saved. Retry saving before leaving.");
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
        { answers },
      );
      setResult(data);
      setConfirm(false);
    } catch (failure) {
      setConfirm(false);
      setError(
        failure.response?.data?.message ??
          "Unable to submit. Your answers remain here for retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (result) return <AssessmentResults result={result} onBack={onBack} purpose={initial.purpose} />;
  if (initial.submitted_at)
    return (
      <section className="learning-section">
        <h2>Historical attempt submitted</h2>
        <p>
          The original stored result is unavailable. No score has been invented.
          Your current skill evidence is available separately.
        </p>
        <Link to="/dashboard/skills">View recorded evidence</Link>
        <button className="btn btn-outline" onClick={onBack}>
          Return to assessments
        </button>
      </section>
    );
  return (
    <div className="learner-workspace assessment-attempt">
      <header className="assessment-attempt-heading">
        <p>{initial.purpose === "placement" ? "Placement assessment" : "Skill checkpoint"}</p>
        <h1>{initial.title}</h1>
      </header>
      <Notice error>{error}</Notice>
      <div className="assessment-attempt-layout">
        <section className="assessment-question" aria-labelledby="assessment-question-heading">
          <div className="assessment-question-status">
            <span>{reviewing ? "Before you submit" : `Question ${index + 1} of ${initial.questions.length}`}</span>
            <span role="status" data-error={saveState === "Answers not saved"}>
              {saveState === "All changes saved" && <Icon icon={faCheck} />} {saveState}
            </span>
          </div>
          <ProgressTrack label="Question position" value={reviewing ? initial.questions.length : index + 1} max={initial.questions.length} />
          <AnimatePresence mode="wait">
            <QuestionSlide key={reviewing ? "review" : index}>
          {reviewing ? <div className="assessment-review">
            <h2 ref={focusQuestion} tabIndex={-1} id="assessment-question-heading">Review your answers</h2>
            <p>{unanswered.length ? `${unanswered.length} ${unanswered.length === 1 ? "question is" : "questions are"} unanswered. You can return to them before you submit.` : "You’ve answered every question. You can revisit any answer before submitting."}</p>
            {unanswered.length > 0 && <ul>
              {unanswered.map((position) => <li key={position}><button type="button" className="btn btn-outline" disabled={waiting} onClick={() => openQuestion(position)}>Question {position + 1}</button></li>)}
            </ul>}
          </div> : <>
            <h2 ref={focusQuestion} tabIndex={-1} id="assessment-question-heading" dir="auto">
              {question && <QuestionText text={question.text} />}
            </h2>
          <fieldset className="assessment-options" disabled={waiting || remaining === 0}>
            <legend>Choose one answer</legend>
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
            </QuestionSlide>
          </AnimatePresence>
          {saveState === "Answers not saved" && remaining > 0 && (
            <button type="button" className="btn btn-outline" disabled={waiting} onClick={() => persist(answers)}>
              Retry saving
            </button>
          )}
          <div className="assessment-question-actions">
            <button
              type="button" className="btn btn-outline"
              disabled={waiting || (!reviewing && index === 0)}
              onClick={() => openQuestion(reviewing ? index : index - 1)}
            >
              <Icon icon={faArrowLeft} /> {reviewing ? "Back to questions" : "Previous"}
            </button>
            {!reviewing && !isLast && <button type="button" className="btn btn-ghost" disabled={waiting || remaining === 0} onClick={() => setReviewing(true)}>Review answers</button>}
            <button
              type="button" className="btn btn-primary"
              disabled={waiting || remaining === 0}
              onClick={() => reviewing ? setConfirm(true) : isLast ? setReviewing(true) : openQuestion(index + 1)}
            >
              {reviewing ? "Submit assessment" : isLast ? "Review answers" : <>Next question <Icon icon={faArrowRight} /></>}
            </button>
          </div>
        </section>
        <aside className="assessment-attempt-sidebar" aria-label="Attempt progress">
          <div className="assessment-clock" data-low={remaining > 0 && remaining <= 60} data-ended={remaining === 0}>
          <span><Icon icon={faClock} /> Time remaining</span>
          <p
            className="assessment-countdown"
            role="timer"
            aria-label="Time remaining"
          >
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          {remaining === 0 && (
            <p role="status">Retrieving the saved-answer result…</p>
          )}
          </div>
          <div className="assessment-navigator">
          <h2>Question progress</h2>
          <p>{answered} of {initial.questions.length} answered</p>
          <ProgressTrack label="Questions answered" value={answered} max={initial.questions.length || 1} />
          <nav className="assessment-question-nav" aria-label="Jump to question">
            {initial.questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                aria-current={!reviewing && i === index ? "step" : undefined}
                aria-label={`Question ${i + 1}${answers[q.id] != null ? ", answered" : ", unanswered"}`}
                data-answered={answers[q.id] != null}
                disabled={waiting}
                onClick={() => openQuestion(i)}
              >
                {i + 1}
                {answers[q.id] != null && <Icon icon={faCheck} />}
              </button>
            ))}
          </nav>
          <button type="button" className="btn btn-outline" disabled={waiting} onClick={leave}>
            {leaving ? "Saving before leaving…" : "Leave and resume later"}
          </button>
          <p className="assessment-timer-note">The timer keeps running if you leave. When time ends, your latest saved answers are submitted and the attempt counts toward your limit.</p>
          </div>
        </aside>
      </div>
      {confirm && (
        <Confirm
          title="Submit your assessment?"
          label="Submit answers"
          busy={busy}
          onConfirm={submit}
          onCancel={() => setConfirm(false)}
        >
          {busy && <div className="assessment-submitting" role="status">
            <span className="orb" aria-hidden="true" /> Submitting your answers…
          </div>}
          <p>{unanswered.length ? "Unanswered questions count as incorrect. " : "All questions are answered. "}You can’t change your answers after submitting.</p>
        </Confirm>
      )}
    </div>
  );
}
