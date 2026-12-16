import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  faArrowRight, faClipboardCheck, faClock, faMagnifyingGlass, faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { Pagination, ResourceState } from "../../learning/components/FeatureUi";
import { useResource } from "../../learning/hooks/useResource";
import { getCsrfCookie } from "../../services/authService";
import api from "../../services/api";
import { AdminStatus } from "../components/AdminData";
import { adminError } from "../services/adminService";
import { AssessmentLibrary } from "./Quizzes";
import "./PlacementAssessments.css";

const endpoint = "/api/admin/placement-assessments/paths";
const pageSize = 8;
const pending = (request) => ["queued", "running"].includes(request?.status);

function PathContext({ path, paths, onPathChange, data }) {
  const required = data?.skills.length ?? 0;
  const covered = data?.published_skill_count ?? 0;
  const uncovered = required - covered;

  return (
    <section className="placement-path-context placement-panel" aria-label="Learning path and coverage">
      <label className="placement-field">
        Learning path
        <select value={path.id} onChange={event => onPathChange(event.target.value)}>
          {paths.map(item => <option key={item.id} value={item.id}>{item.title}{!item.is_active && " (inactive)"}</option>)}
        </select>
      </label>
      <div className="placement-path-coverage">
        <div className="placement-coverage-heading">
          <strong>Published coverage</strong>
          {required > 0 && <span>{covered} of {required} skills</span>}
        </div>
        {required > 0 && (
          <progress value={covered} max={required} aria-label="Required skills with published questions"
            aria-valuetext={`${covered} of ${required} skills`} />
        )}
        {data && <p>{required === 0 ? "No required skills have been assigned."
          : uncovered === 0 ? "Every required skill has published questions."
          : `${uncovered} ${uncovered === 1 ? "skill needs" : "skills need"} published questions.`}</p>}
      </div>
    </section>
  );
}

function SkillPicker({ skills, selected, maxQuestions, onSelection }) {
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [coverage, setCoverage] = useState(skills.some(skill => !skill.has_published_questions) ? "missing" : "all");
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const groups = [...new Set(skills.map(skill => skill.group).filter(Boolean))].sort();
  const matches = skills.filter(skill =>
    (!group || skill.group === group)
    && (coverage !== "missing" || !skill.has_published_questions)
    && (coverage !== "published" || skill.has_published_questions)
    && (coverage !== "selected" || selected.has(skill.id))
    && [skill.name, skill.group, skill.slug, skill.catalog_key].join(" ").toLowerCase().includes(query));
  const lastPage = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, lastPage);
  const start = (currentPage - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  const remaining = visible.filter(skill => !selected.has(skill.id));
  const canAddPage = selected.size + remaining.length <= maxQuestions;

  function updateFilter(setValue, value) {
    setValue(value);
    setPage(1);
  }

  function togglePage() {
    const next = new Set(selected);
    if (remaining.length) remaining.forEach(skill => next.add(skill.id));
    else visible.forEach(skill => next.delete(skill.id));
    onSelection(next);
  }

  function toggleSkill(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelection(next);
  }

  return (
    <section className="placement-picker placement-panel" aria-labelledby="placement-skills-heading">
      <header className="placement-panel-heading">
        <div>
          <h2 id="placement-skills-heading">Skills to assess</h2>
          <p>Choose the required skills to include in this draft.</p>
        </div>
        <span className="placement-selection-count" role="status">{selected.size} selected</span>
      </header>
      <div className="placement-filters">
        <label className="placement-field">
          Find a skill
          <span className="placement-search">
            <Icon icon={faMagnifyingGlass} />
            <input type="search" placeholder="Search by skill or technology" value={search}
              onChange={event => updateFilter(setSearch, event.target.value)} />
          </span>
        </label>
        <label className="placement-field">
          Skill group
          <select value={group} onChange={event => updateFilter(setGroup, event.target.value)}>
            <option value="">All groups</option>
            {groups.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="placement-field">
          Coverage
          <select value={coverage} onChange={event => updateFilter(setCoverage, event.target.value)}>
            <option value="all">All skills</option>
            <option value="missing">Needs questions</option>
            <option value="published">Published</option>
            <option value="selected">Selected skills</option>
          </select>
        </label>
      </div>
      <div className="placement-list-toolbar">
        <span role="status">{visible.length ? `${start + 1}–${start + visible.length} of ${matches.length} skills` : "0 matching skills"}</span>
        <div>
          {visible.length > 0 && (
            <button type="button" className="btn btn-ghost" disabled={!canAddPage} onClick={togglePage}>
              {remaining.length ? "Select page" : "Deselect page"}
            </button>
          )}
          {selected.size > 0 && <button type="button" className="btn btn-ghost" onClick={() => onSelection(new Set())}>Clear selection</button>}
          {selected.size > 0 && <a className="btn btn-ghost placement-settings-shortcut" href="#placement-draft-settings">Draft settings</a>}
        </div>
      </div>
      {visible.length ? (
        <ul className="placement-skill-list">
          {visible.map(skill => (
            <li key={skill.id}>
              <label className="placement-skill-choice">
                <input type="checkbox" checked={selected.has(skill.id)} onChange={() => toggleSkill(skill.id)}
                  disabled={!selected.has(skill.id) && selected.size >= maxQuestions} />
                <TechnologyMark technology={skill.catalog_key ?? skill.slug} name={skill.name} iconUrl={skill.icon_url} size="sm" />
                <span className="placement-skill-name">
                  <strong>{skill.name}</strong>
                  {skill.group && <small>{skill.group}</small>}
                </span>
                <AdminStatus value={skill.has_published_questions ? "published" : "pending"}
                  label={skill.has_published_questions ? "Published" : "Needs questions"} />
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="placement-picker-empty">{coverage === "selected" && !selected.size ? "Choose skills using another coverage filter." : "Try another search or filter."}</p>
      )}
      <Pagination data={{ last_page: lastPage }} page={currentPage} setPage={setPage} />
    </section>
  );
}

function DraftSettings({ chosen, maxQuestions, questionCount, setQuestionCount, busy, failed, onGenerate }) {
  const total = Number(questionCount);
  const minimum = Math.max(1, chosen.length);
  const countValid = Number.isInteger(total) && total >= minimum && total <= maxQuestions;
  const perSkill = chosen.length ? Math.floor(total / chosen.length) : 0;
  const uneven = chosen.length && total % chosen.length;

  return (
    <form className="placement-settings placement-panel" onSubmit={onGenerate} aria-labelledby="placement-draft-settings">
      <header className="placement-panel-heading">
        <div>
          <h2 id="placement-draft-settings" tabIndex={-1}>Draft settings</h2>
          <p>Review the AI draft before publishing it.</p>
        </div>
      </header>
      <div className="placement-settings-body">
        {chosen.length > 0 ? (
          <details className="placement-selection-details">
            <summary>{chosen.length} {chosen.length === 1 ? "skill" : "skills"} selected</summary>
            <ul>{chosen.map(skill => <li key={skill.id}>{skill.name}</li>)}</ul>
          </details>
        ) : <p className="placement-selection-empty">Select a skill to start your draft.</p>}
        <label className="placement-field">
          Total questions
          <input type="number" min={minimum} max={maxQuestions} step="1" required
            aria-describedby="placement-count-help" aria-invalid={questionCount !== "" && !countValid}
            value={questionCount} onChange={event => setQuestionCount(event.target.value)} />
        </label>
        <p id="placement-count-help">{minimum}–{maxQuestions} questions. Each selected skill gets at least one.</p>
        {chosen.length > 0 && countValid && (
          <p className="placement-distribution" role="status">
            {uneven ? `${perSkill}–${perSkill + 1}` : perSkill} {perSkill === 1 && !uneven ? "question" : "questions"} per skill
          </p>
        )}
      </div>
      <footer className="placement-settings-footer">
        <button className="btn btn-primary" type="submit" disabled={busy || !chosen.length || !countValid}>
          <Icon icon={faWandMagicSparkles} />
          {busy ? "Queuing…" : failed ? "Retry generation" : "Generate AI draft"}
        </button>
      </footer>
    </form>
  );
}

function SelectedPath({ path, aiConfigured, edit, resource }) {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState(() => new Set());
  const [questionCount, setQuestionCount] = useState("20");
  const [accepted, setAccepted] = useState(null);
  const statusHeading = useRef(null);
  const data = resource.data;
  const generation = accepted && accepted.previous === data?.generation ? accepted.request : data?.generation;
  const generating = pending(generation);
  const chosen = data?.skills.filter(({ id }) => selection.has(id)) ?? [];
  const selected = new Set(chosen.map(({ id }) => id));
  const refresh = useEffectEvent(() => resource.refresh());

  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => refresh(), 5000);
    return () => clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    if (accepted && generating) statusHeading.current?.focus();
  }, [accepted, generating]);

  async function generate(event) {
    event.preventDefault();
    const total = Number(questionCount);
    if (busy || generating || !aiConfigured || !chosen.length || !Number.isInteger(total)
      || total < chosen.length || total > data.max_questions) return;
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      const response = await api.post(`${endpoint}/${path.id}/generate`, { skill_ids: [...selected], question_count: total });
      setAccepted({ previous: data.generation, request: response.data });
      resource.refresh();
    } catch (error) {
      setNotice(adminError(error, "Unable to schedule placement generation."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResourceState resource={resource}>
      {data && <>
        <span className="sr-only" role="status">
          {data.has_generated_draft ? "Placement draft is ready to review."
            : generation?.status === "queued" ? "Placement draft queued."
            : generating ? "Generating placement questions." : ""}
        </span>
        {(notice || generation?.status === "failed") && <Notice error>{notice ?? generation.error}</Notice>}
        {generating ? (
          <section className="placement-generation-state placement-panel" aria-labelledby="placement-status-heading">
            <span className="placement-state-icon"><Icon icon={faClock} /></span>
            <div>
              <h2 ref={statusHeading} id="placement-status-heading" tabIndex={-1}>
                AI placement draft
              </h2>
              <p>You can leave this page. The draft will appear in the assessment library when it’s ready.</p>
            </div>
            <AdminStatus value="processing" label={generation.status === "queued" ? "Queued" : "Generating"} />
          </section>
        ) : data.has_generated_draft ? (
          <section className="placement-generation-state placement-panel" aria-labelledby="placement-ready-heading">
            <span className="placement-state-icon"><Icon icon={faClipboardCheck} /></span>
            <div>
              <h2 id="placement-ready-heading">Placement draft ready</h2>
              <p>Review the questions and answer key before publishing.</p>
            </div>
            <Link className="btn btn-primary" to={`?path=${path.id}&edit=${generation.quiz_id}`}>Review draft <Icon icon={faArrowRight} /></Link>
          </section>
        ) : !data.skills.length || !aiConfigured ? (
          <section className="placement-panel placement-unavailable">
            <h2>AI draft generation</h2>
            <p>{!data.skills.length ? "Add required skills in Curriculum to prepare this path for placement."
              : "AI generation is unavailable. You can add a manual assessment below."}</p>
          </section>
        ) : (
          <div className="placement-builder">
            <SkillPicker skills={data.skills} selected={selected} maxQuestions={data.max_questions} onSelection={setSelection} />
            <DraftSettings chosen={chosen} maxQuestions={data.max_questions} questionCount={questionCount}
              setQuestionCount={setQuestionCount} busy={busy} failed={generation?.status === "failed"} onGenerate={generate} />
          </div>
        )}
        <AssessmentLibrary key={edit ?? "library"} placement={{ pathId: path.id, title: path.title, skills: data.skills }}
          revision={data.generation?.quiz_id} onChanged={resource.refresh} />
      </>}
    </ResourceState>
  );
}

export default function PlacementAssessments() {
  const [params, setParams] = useSearchParams();
  const resource = useResource(endpoint);
  const paths = resource.data?.paths ?? [];
  const path = paths.find(item => String(item.id) === params.get("path")) ?? paths[0];
  const detail = useResource(path ? `${endpoint}/${path.id}` : null);

  return (
    <div className="placement-workspace">
      <Header title={<><Icon icon={faClipboardCheck} /> Placement assessments</>}>
        Assess what learners know before they start a path.
      </Header>
      <ResourceState resource={resource}>
        {path ? <>
          <PathContext path={path} paths={paths} data={detail.data} onPathChange={id => setParams({ path: id })} />
          <SelectedPath key={path.id} path={path} aiConfigured={resource.data.ai_configured} edit={params.get("edit")} resource={detail} />
        </> : <p className="placement-panel placement-unavailable">Create a learning path in <Link to="/admin/curriculum">Curriculum</Link> to add a placement assessment.</p>}
      </ResourceState>
    </div>
  );
}
