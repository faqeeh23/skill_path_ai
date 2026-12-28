import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { LearnerPageHeader } from "../LearnerWorkspace";

const PAGE_SIZE = 15;
const labels = {
  all: "All skills",
  unassessed: "Not assessed",
  below_target: "Below target",
  mastered: "Target reached",
  recorded: "Recorded without a target",
  optional: "Optional outcomes",
};
const percent = (value) => `${Math.round(value * 100)}%`;

function evidenceState(skill) {
  if (skill.mastery_score == null) return "unassessed";
  if (skill.target_mastery == null) return "recorded";
  return Number(skill.mastery_score) >= Number(skill.target_mastery) ? "mastered" : "below_target";
}

function SkillRow({ skill, state }) {
  const mastery = skill.mastery_score == null ? null : Number(skill.mastery_score);
  const target = skill.target_mastery == null ? null : Number(skill.target_mastery);
  return (
    <tr>
      <th scope="row">
        <span className="learner-skill-identity">
          <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
          <span>{skill.name}{skill.is_required === false && <small>Optional outcome</small>}</span>
        </span>
      </th>
      <td><span className="learner-state" data-state={state}>{labels[state]}</span>{mastery != null && <strong className="learner-skill-value">{percent(mastery)}</strong>}</td>
      <td>
        {target == null ? <span className="learner-muted">No target</span> : <strong>{percent(target)}</strong>}
        {mastery != null && target != null && mastery < target && <small>{Math.round((target - mastery) * 100)} points to go</small>}
      </td>
      <td><div className="learner-skill-links">
        <Link to={`/dashboard/path?skill=${skill.id}`}>Roadmap</Link>
        <Link to={`/dashboard/assessment?skill=${skill.id}`}>View quizzes</Link>
      </div>
      {skill.updated_at && <small>Updated {new Date(skill.updated_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</small>}
      </td>
    </tr>
  );
}

function SkillEvidence({ skills, focusedSkill, clearFocus }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const entries = skills.map((skill) => ({ skill, state: evidenceState(skill) }));
  const assessed = entries.filter(({ state }) => state !== "unassessed").length;
  const mastered = entries.filter(({ state }) => state === "mastered").length;
  const query = search.trim().toLowerCase();
  const visible = entries.filter(({ skill, state }) => focusedSkill ? String(skill.id) === focusedSkill
    : (filter === "all" || (filter === "optional" ? skill.is_required === false : state === filter))
      && skill.name.toLowerCase().includes(query));
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = visible.slice(start, start + PAGE_SIZE);

  return (
    <>
      <dl className="learner-evidence-totals">
        <div><dt>Skills assessed</dt><dd>{assessed} <span>/ {skills.length}</span></dd></div>
        <div><dt>Targets reached</dt><dd>{mastered}</dd></div>
        <div><dt>Awaiting evidence</dt><dd>{skills.length - assessed}</dd></div>
      </dl>
      <section className="learner-panel learner-evidence" aria-labelledby="skill-evidence-heading">
        <header className="learner-panel-heading">
          <div><h2 id="skill-evidence-heading">Skill records</h2>
            <p role="status">{rows.length ? `Showing ${start + 1}–${start + rows.length} of ${visible.length}` : "No results"}</p>
          </div>
          {focusedSkill ? <button type="button" className="btn btn-outline" onClick={clearFocus}>Show all skills</button> : (
            <div className="learner-toolbar">
              <label className="learner-field">Find a skill
                <input type="search" placeholder="Search by skill name" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </label>
              <label className="learner-field">Evidence status
                <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }}>
                  {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          )}
        </header>
        {rows.length > 0 ? (
          <div className="learner-table-scroll" role="region" aria-label="Skill records table" tabIndex={0}>
            <table className="learner-evidence-table">
              <thead><tr><th scope="col">Skill</th><th scope="col">Mastery</th><th scope="col">Target</th><th scope="col">Review</th></tr></thead>
              <tbody>{rows.map(({ skill, state }) => <SkillRow key={skill.id} skill={skill} state={state} />)}</tbody>
            </table>
          </div>
        ) : <div className="learner-panel-body">
          <p>{skills.length ? "No skills match this view." : "Skill records will appear after you choose a path or take an assessment."}</p>
          {!focusedSkill && (search || filter !== "all") && <button type="button" className="btn btn-outline" onClick={() => { setSearch(""); setFilter("all"); setPage(1); }}>Clear filters</button>}
        </div>}
        {pageCount > 1 && <nav className="learner-evidence-pagination" aria-label="Skill record pages">
          <button type="button" className="btn btn-outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage} of {pageCount}</span>
          <button type="button" className="btn btn-outline" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
        </nav>}
      </section>
      <p className="learner-evidence-footnote">Mastery is calculated from assessments. A skill without evidence has no score yet.</p>
    </>
  );
}

export default function SkillProfile() {
  const resource = useResource("/api/student/skills");
  const [params, setParams] = useSearchParams();
  const focusedSkill = params.get("skill");

  return (
    <div className="learner-workspace">
      <LearnerPageHeader title="Your skill evidence" description={resource.data?.path?.title}>
        <Link className="btn btn-outline" to="/dashboard/path">Open roadmap</Link>
      </LearnerPageHeader>
      <ResourceState resource={resource}>
        {resource.data && <SkillEvidence key={focusedSkill ?? "all"} skills={resource.data.skills ?? []} focusedSkill={focusedSkill} clearFocus={() => {
          setParams((current) => { const next = new URLSearchParams(current); next.delete("skill"); return next; });
        }} />}
      </ResourceState>
    </div>
  );
}
