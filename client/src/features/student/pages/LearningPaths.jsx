import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Header, Empty, Notice, Confirm } from "../../../components/ui/SharedUi";
import CareerGoalLabel from "../../../components/ui/CareerGoalLabel";
import { activateStudentPath, getStudentPaths } from "../../services/catalogService";

export default function LearningPaths() {
  const [request, setRequest] = useState(0);
  const [result, setResult] = useState(null);
  const [switchTo, setSwitchTo] = useState(null);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState("");
  const current = result?.request === request ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    getStudentPaths(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult({ request, data }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ request, error: true }); });
    return () => controller.abort();
  }, [request]);

  async function resumePath() {
    setChanging(true);
    setError("");
    try {
      await activateStudentPath(switchTo.path.slug);
      setSwitchTo(null);
      setRequest((previous) => previous + 1);
    } catch (failure) {
      setError(failure.response?.status === 404
        ? "This path is no longer available."
        : "Unable to resume this path. Try again.");
    } finally {
      setChanging(false);
    }
  }

  const enrollments = current?.data?.enrollments;
  const active = enrollments?.find((item) => item.status === "active");
  const lessons = current?.data?.lessons;

  return <>
    <Header title="Your learning paths" action={
      <Link className="btn btn-outline" to="/dashboard/explore">Explore paths by career goal</Link>
    } />
    {!current && <p role="status">Loading your learning paths…</p>}
    {current?.error && <>
      <Notice error>Unable to load your learning paths.</Notice>
      <button className="btn btn-outline" onClick={() => setRequest((previous) => previous + 1)}>Try again</button>
    </>}
    {enrollments?.length === 0 && <Empty title="No enrollments yet" to="/dashboard/explore" label="Choose a learning path">
      Find a curriculum for your career goal.
    </Empty>}
    {enrollments?.length > 0 && <div className="sp-enrollments">
      {enrollments.map((item) => <section className="sp-panel" key={item.id}>
        <span className="sp-tag">{item.status === "active" ? "Active enrollment" : "Paused enrollment"}</span>
        <h2>{item.path.title}</h2>
        <p><CareerGoalLabel goal={item.path.career_goal} /></p>
        <p>{item.completed_lessons_count} of {item.lessons_count} lessons completed</p>
        {item.path.is_active && item.status === "active" && <Link className="btn btn-outline"
          to={`/dashboard/explore/${item.path.slug}`}>View path skills</Link>}
        {item.path.is_active && item.status === "paused" && <button className="btn btn-outline"
          onClick={() => { setError(""); setSwitchTo(item); }}>Resume this path</button>}
        {!item.path.is_active && <p>This curriculum has been archived.</p>}
      </section>)}
    </div>}
    {active && <section className="sp-panel">
      <h2>Lesson plan for {active.path.title}</h2>
      {lessons.length ? <ol>{lessons.map((item) => <li className="sp-list-row" key={item.id}>
        <div>
          <h3><Link to={`/dashboard/lessons/${item.lesson.id}`}>{item.lesson.title}</Link></h3>
          {item.reason && <p>{item.reason}</p>}
        </div>
        <span className="sp-tag">{item.completed_at ? "Completed" : "Upcoming"}</span>
      </li>)}</ol> : <p>No lessons have been assigned to this enrollment yet.</p>}
      {lessons.some((item) => !item.completed_at) &&
        <Link className="btn btn-primary" to="/dashboard">Go to next lesson</Link>}
    </section>}
    {switchTo && <Confirm title={`Resume ${switchTo.path.title}?`} label="Resume path" busy={changing}
      onConfirm={resumePath} onCancel={() => setSwitchTo(null)}>
      {active && <p>Your current path will pause and its progress will be saved.</p>}
      {error && <p role="alert">{error}</p>}
    </Confirm>}
  </>;
}
