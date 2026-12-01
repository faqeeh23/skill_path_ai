import { useEffect, useState } from "react";
import { Header, Empty, Notice } from "../../../components/ui/SharedUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import CareerGoalLabel from "../../../components/ui/CareerGoalLabel";
import { getStudentSkills } from "../../services/catalogService";

export default function SkillProfile() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const current = result?.attempt === attempt ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    getStudentSkills(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult({ data, attempt }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true, attempt }); });
    return () => controller.abort();
  }, [attempt]);

  const path = current?.data?.path;
  return <>
    <Header title="Your skills" eyebrow={path?.career_goal && <CareerGoalLabel goal={path.career_goal} />}>{path?.title}</Header>
    {!current && <p role="status">Loading your skill profile…</p>}
    {current?.error && <><Notice error>Unable to load your skill profile.</Notice>
      <button className="btn btn-outline" onClick={() => setAttempt(attempt + 1)}>Try again</button></>}
    {current?.data && (current.data.skills.length ? <div className="sp-skill-grid">{current.data.skills.map((skill) => {
      const score = skill.mastery_score === null ? null : Math.round(Number(skill.mastery_score) * 100);
      return <section className="sp-panel" key={skill.id}>
        <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
        <h2>{skill.name}</h2>
        {skill.is_required === false && <p>Optional path skill</p>}
        {skill.is_required === null && current.data.path && <p>Outside your active path</p>}
        {skill.target_mastery != null && <p>Path target {Math.round(Number(skill.target_mastery) * 100)}%</p>}
        {score === null ? <p className="sp-unassessed">No mastery score recorded.</p> : <>
          <p>{score}% recorded mastery</p>
          <progress value={score} max="100" aria-label={`${skill.name} mastery`} />
          {skill.updated_at && <p>Updated {new Date(skill.updated_at).toLocaleDateString()}</p>}
        </>}
      </section>;
    })}</div> : <Empty title="No skills to display" to="/dashboard/explore" label="Browse learning paths">
      Assigned skills and assessment results will appear here when available.
    </Empty>)}
  </>;
}
