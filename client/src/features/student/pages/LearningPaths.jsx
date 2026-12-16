import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { activateStudentPath, pathActivationError } from "../../services/catalogService";
import { Confirm, Icon } from "../../../components/ui/SharedUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import RoadmapBoard from "../components/RoadmapBoard";
import PathActivationFeedback from "../components/PathActivationFeedback";
import { LearnerNextStep, LearnerPageHeader } from "../LearnerWorkspace";

const outcomeLabels = { unassessed: "Not assessed", mastered: "Target reached", below_target: "Below target" };

function RoadmapOutcome({ skill, active, expanded }) {
  return (
    <li>
      <details className="learner-outcome" open={expanded || undefined}>
        <summary>
          <Icon icon={faChevronRight} />
          <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
          <strong>{skill.name}</strong>
          <span className="learner-state" data-state={skill.state}>{outcomeLabels[skill.state]}</span>
        </summary>
        <div className="learner-outcome-body">
          <p>{skill.required ? "Required" : "Optional"} outcome
            {skill.mastery != null && ` · ${Math.round(skill.mastery * 100)}% mastery`}
            {skill.gap > 0 && ` · ${Math.round(skill.gap * 100)} points below target`}
          </p>
          {skill.prerequisites.length > 0 && <p>Prerequisites · {skill.prerequisites.map((item) => item.name).join(", ")}</p>}
          {skill.lessons.length > 0 ? (
            <ul className="learner-outcome-lessons">
              {skill.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <div>
                    <strong>{lesson.title}</strong>
                    <p>{lesson.completed_at ? "Completed" : lesson.optional_review ? "Optional review" : lesson.source === "remedial" ? "Checkpoint practice" : "Upcoming"}{lesson.difficulty && ` · ${lesson.difficulty}`}</p>
                    {lesson.reason && <p>{lesson.reason}</p>}
                    {lesson.access && !lesson.access.allowed && <p>{lesson.access.can_unlock ? `${lesson.access.remaining} trial unlocks left` : "Subscription access required"}</p>}
                  </div>
                  {active && <Link to={`/dashboard/lessons/${lesson.id}`}>{lesson.completed_at || lesson.optional_review ? "Review lesson" : "Open lesson"}</Link>}
                </li>
              ))}
            </ul>
          ) : <p>{skill.state === "unassessed" ? "Placement evidence is needed before lessons can be assigned." : skill.state === "mastered" ? "No required lesson for this outcome." : "No ready lesson is assigned yet. Check prerequisites or available content."}</p>}
          <Link to={`/dashboard/assessment?skill=${skill.id}`}>Assessment evidence</Link>
        </div>
      </details>
    </li>
  );
}

export default function LearningPaths() {
  const [params, setParams] = useSearchParams();
  const enrollment = params.get("enrollment");
  const selectedSkill = params.get("skill");
  const resource = useResource(`/api/student/paths${enrollment ? `?enrollment_id=${encodeURIComponent(enrollment)}` : ""}`);
  const [view, setView] = useState("list");
  const [search, setSearch] = useState("");
  const [switchTo, setSwitchTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const data = resource.data;
  const focus = data?.enrollments.find((item) => item.id === data.focus_enrollment_id);
  const outcomes = data?.roadmap ?? [];
  const query = search.trim().toLowerCase();
  const visible = outcomes.filter((skill) => selectedSkill ? String(skill.id) === selectedSkill : `${skill.name} ${skill.stage}`.toLowerCase().includes(query));
  const stages = new Map();
  for (const skill of visible) {
    if (!stages.has(skill.stage)) stages.set(skill.stage, []);
    stages.get(skill.stage).push(skill);
  }

  async function resume() {
    setBusy(true);
    setError(null);
    try {
      await activateStudentPath(switchTo.path.slug);
      setSwitchTo(null);
      resource.refresh();
    } catch (failure) {
      setError(pathActivationError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="learner-workspace">
      <LearnerPageHeader title="Your personal roadmap" description="Browse the outcomes in your path and see which lessons are available.">
        <Link className="btn btn-outline" to="/dashboard/explore">Explore paths</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {data && !focus && (
          <section className="learner-panel learner-panel-body">
            <h2>Choose a learning path</h2>
            <p>A path gives you a roadmap of the skills you’ll work toward.</p>
            <Link className="btn btn-primary" to="/dashboard/onboarding">Choose your goal</Link>
          </section>
        )}
        {focus && <>
          <div className="learner-path-heading">
            <div>
              <div className="learner-path-context">
                <span>{focus.path.career_goal?.name}</span>
                <span className="learner-state" data-state={focus.status}>{focus.status === "active" ? "Active path" : "Paused path"}</span>
              </div>
              <h2>{focus.path.title}</h2>
            </div>
            {data.enrollments.length > 1 && <label className="learner-field">Switch roadmap
              <select value={focus.id} onChange={(event) => {
                setSearch("");
                setParams({ enrollment: event.target.value });
              }}>
                {data.enrollments.map((item) => <option key={item.id} value={item.id}>{item.path.title}{item.status === "active" ? " (active)" : ""}</option>)}
              </select>
            </label>}
            {focus.status === "paused" && focus.path.is_active && (
              <button type="button" className="btn btn-primary" onClick={() => { setError(null); setSwitchTo(focus); }}>Resume this path</button>
            )}
          </div>
          {data.journey && focus.status === "active" && <LearnerNextStep journey={data.journey} onRoadmap headingId="roadmap-next-step" />}
          <section className="learner-roadmap" aria-labelledby="roadmap-outcomes">
            <div className="learner-panel-heading learner-roadmap-heading">
              <div><h2 id="roadmap-outcomes">Learning outcomes</h2><p role="status">{visible.length} of {outcomes.length} outcomes</p></div>
              <div className="learner-toolbar">
                {selectedSkill ? <button className="btn btn-outline" type="button" onClick={() => {
                  setSearch("");
                  setParams((current) => { const next = new URLSearchParams(current); next.delete("skill"); return next; });
                }}>Show all outcomes</button> : <label className="learner-field">Find an outcome
                  <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search skills or stages" />
                </label>}
                <div className="learner-view-switch" role="group" aria-label="Roadmap view">
                  {["list", "map"].map((mode) => <button type="button" key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>{mode === "list" ? "List" : "Map"}</button>)}
                </div>
              </div>
            </div>
            {view === "map" ? <RoadmapBoard stages={stages}
              renderSkill={skill => <RoadmapOutcome skill={skill} active={focus.status === "active"} expanded />} />
              : <div className="learner-stages" data-view={view}>
              {[...stages].map(([stage, skills], index) => (
                <details key={stage} className="learner-stage" open={view === "list" && index === 0 || Boolean(query || selectedSkill)}>
                  <summary>
                    <Icon icon={faChevronRight} />
                    <strong>{stage}</strong>
                    <span>{skills.length} outcomes</span>
                  </summary>
                  <ul>
                    {skills.map((skill) => <RoadmapOutcome key={skill.id} skill={skill} active={focus.status === "active"} expanded={Boolean(selectedSkill)} />)}
                  </ul>
                </details>
              ))}
            </div>}
            {!visible.length && <p className="learner-panel-body learner-muted">{outcomes.length ? "No matching outcomes. Try another search." : "This path has no outcomes yet."}</p>}
          </section>
        </>}
      </ResourceState>
      {switchTo && (
        <Confirm title={`Resume ${switchTo.path.title}?`} label="Resume path" busy={busy} onConfirm={resume} onCancel={() => setSwitchTo(null)}>
          <p>Your current path will pause. You can return to its evidence and completed lessons later.</p>
          <PathActivationFeedback error={error} />
        </Confirm>
      )}
    </div>
  );
}
