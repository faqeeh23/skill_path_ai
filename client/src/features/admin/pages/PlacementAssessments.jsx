import { useLanguage } from "../../../hooks/useLanguage";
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
  const { t } = useLanguage();
  const required = data?.skills.length ?? 0;
  const covered = data?.published_skill_count ?? 0;
  const uncovered = required - covered;

  return (
    <section className="placement-path-context placement-panel" aria-label={t("Learning path and coverage", "مسار التعلّم والتغطية")}>
      <label className="placement-field">
        {t("Learning path", "مسار التعلّم")}
        <select value={path.id} onChange={event => onPathChange(event.target.value)}>
          {paths.map(item => <option key={item.id} value={item.id}>{item.title}{!item.is_active && " (inactive)"}</option>)}
        </select>
      </label>
      <div className="placement-path-coverage">
        <div className="placement-coverage-heading">
          <strong>{t("Published coverage", "تغطية الأسئلة المنشورة")}</strong>
          {required > 0 && <span>{t(`${covered} of ${required} skills`, `${covered} من ${required} مهارة`)}</span>}
        </div>
        {required > 0 && (
          <progress value={covered} max={required} aria-label={t("Required skills with published questions", "المهارات المطلوبة التي لها أسئلة منشورة")}
            aria-valuetext={t(`${covered} of ${required} skills`, `${covered} من ${required} مهارة`)} />
        )}
        {data && <p>{required === 0 ? t("No required skills have been assigned.", "لم تُحدّد مهارات مطلوبة.")
          : uncovered === 0 ? t("Every required skill has published questions.", "توجد أسئلة منشورة لكل المهارات المطلوبة.")
          : t(`${uncovered} ${uncovered === 1 ? "skill needs" : "skills need"} published questions.`, `عدد المهارات التي تحتاج إلى أسئلة منشورة ${uncovered}`)}</p>}
      </div>
    </section>
  );
}

function SkillPicker({ skills, selected, maxQuestions, onSelection }) {
  const { t } = useLanguage();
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
          <h2 id="placement-skills-heading">{t("Skills to assess", "المهارات المطلوب تقييمها")}</h2>
          <p>{t("Choose the required skills to include in this draft.", "اختر المهارات المطلوبة لهذه المسودة.")}</p>
        </div>
        <span className="placement-selection-count" role="status">{t(`${selected.size} selected`, `المحدّد ${selected.size}`)}</span>
      </header>
      <div className="placement-filters">
        <label className="placement-field">
          {t("Find a skill", "البحث عن مهارة")}
          <span className="placement-search">
            <Icon icon={faMagnifyingGlass} />
            <input type="search" placeholder={t("Search by skill or technology", "ابحث بمهارة أو تقنية")} value={search}
              onChange={event => updateFilter(setSearch, event.target.value)} />
          </span>
        </label>
        <label className="placement-field">
          {t("Skill group", "مجموعة المهارات")}
          <select value={group} onChange={event => updateFilter(setGroup, event.target.value)}>
            <option value="">{t("All groups", "كل المجموعات")}</option>
            {groups.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="placement-field">
          {t("Coverage", "التغطية")}
          <select value={coverage} onChange={event => updateFilter(setCoverage, event.target.value)}>
            <option value="all">{t("All skills", "كل المهارات")}</option>
            <option value="missing">{t("Needs questions", "تحتاج إلى أسئلة")}</option>
            <option value="published">{t("Published", "منشور")}</option>
            <option value="selected">{t("Selected skills", "المهارات المحددة")}</option>
          </select>
        </label>
      </div>
      <div className="placement-list-toolbar">
        <span role="status">{visible.length ? t(`${start + 1}–${start + visible.length} of ${matches.length} skills`, `${start + 1}–${start + visible.length} من ${matches.length} مهارة`) : t("0 matching skills", "لا توجد مهارات مطابقة")}</span>
        <div>
          {visible.length > 0 && (
            <button type="button" className="btn btn-ghost" disabled={!canAddPage} onClick={togglePage}>
              {remaining.length ? t("Select page", "تحديد الصفحة") : t("Deselect page", "إلغاء تحديد الصفحة")}
            </button>
          )}
          {selected.size > 0 && <button type="button" className="btn btn-ghost" onClick={() => onSelection(new Set())}>{t("Clear selection", "مسح التحديد")}</button>}
          {selected.size > 0 && <a className="btn btn-ghost placement-settings-shortcut" href="#placement-draft-settings">{t("Draft settings", "إعدادات المسودة")}</a>}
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
                  label={skill.has_published_questions ? t("Published", "منشور") : t("Needs questions", "تحتاج إلى أسئلة")} />
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="placement-picker-empty">{coverage === "selected" && !selected.size ? t("Choose skills using another coverage filter.", "غيّر مرشّح التغطية لاختيار المهارات.") : t("Try another search or filter.", "جرّب بحثًا أو مرشّحًا آخر.")}</p>
      )}
      <Pagination data={{ last_page: lastPage }} page={currentPage} setPage={setPage} />
    </section>
  );
}

function DraftSettings({ chosen, maxQuestions, questionCount, setQuestionCount, busy, failed, onGenerate }) {
  const { t } = useLanguage();
  const total = Number(questionCount);
  const minimum = Math.max(1, chosen.length);
  const countValid = Number.isInteger(total) && total >= minimum && total <= maxQuestions;
  const perSkill = chosen.length ? Math.floor(total / chosen.length) : 0;
  const uneven = chosen.length && total % chosen.length;

  return (
    <form className="placement-settings placement-panel" onSubmit={onGenerate} aria-labelledby="placement-draft-settings">
      <header className="placement-panel-heading">
        <div>
          <h2 id="placement-draft-settings" tabIndex={-1}>{t("Draft settings", "إعدادات المسودة")}</h2>
          <p>{t("Review the AI draft before publishing it.", "راجع مسودة الذكاء الاصطناعي قبل نشرها.")}</p>
        </div>
      </header>
      <div className="placement-settings-body">
        {chosen.length > 0 ? (
          <details className="placement-selection-details">
            <summary>{t(`${chosen.length} ${chosen.length === 1 ? "skill" : "skills"} selected`, `المهارات المحددة ${chosen.length}`)}</summary>
            <ul>{chosen.map(skill => <li key={skill.id}>{skill.name}</li>)}</ul>
          </details>
        ) : <p className="placement-selection-empty">{t("Select a skill to start your draft.", "اختر مهارة لبدء المسودة.")}</p>}
        <label className="placement-field">
          {t("Total questions", "إجمالي الأسئلة")}
          <input type="number" min={minimum} max={maxQuestions} step="1" required
            aria-describedby="placement-count-help" aria-invalid={questionCount !== "" && !countValid}
            value={questionCount} onChange={event => setQuestionCount(event.target.value)} />
        </label>
        <p id="placement-count-help">{t(`${minimum}–${maxQuestions} questions. Each selected skill gets at least one.`, `من ${minimum} إلى ${maxQuestions} سؤالًا، بمعدّل سؤال واحد على الأقل لكل مهارة محددة.`)}</p>
        {chosen.length > 0 && countValid && (
          <p className="placement-distribution" role="status">
            {uneven ? `${perSkill}–${perSkill + 1}` : perSkill} {t(perSkill === 1 && !uneven ? "question per skill" : "questions per skill", "سؤال لكل مهارة")}
          </p>
        )}
      </div>
      <footer className="placement-settings-footer">
        <button className="btn btn-primary" type="submit" disabled={busy || !chosen.length || !countValid}>
          <Icon icon={faWandMagicSparkles} />
          {busy ? t("Queuing…", "جارٍ إرسال الطلب…") : failed ? t("Retry generation", "إعادة محاولة التوليد") : t("Generate AI draft", "توليد مسودة بالذكاء الاصطناعي")}
        </button>
      </footer>
    </form>
  );
}

function SelectedPath({ path, aiConfigured, edit, resource }) {
  const { t } = useLanguage();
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
      setNotice(adminError(error, t("Unable to schedule placement generation.", "تعذّرت جدولة توليد تقييم تحديد المستوى.")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResourceState resource={resource}>
      {data && <>
        <span className="sr-only" role="status">
          {data.has_generated_draft ? t("Placement draft is ready to review.", "مسودة تقييم تحديد المستوى جاهزة للمراجعة.")
            : generation?.status === "queued" ? t("Placement draft queued.", "مسودة تقييم تحديد المستوى في قائمة الانتظار.")
            : generating ? t("Generating placement questions.", "جارٍ توليد أسئلة تحديد المستوى.") : ""}
        </span>
        {(notice || generation?.status === "failed") && <Notice error>{notice ?? generation.error}</Notice>}
        {generating ? (
          <section className="placement-generation-state placement-panel" aria-labelledby="placement-status-heading">
            <span className="placement-state-icon"><Icon icon={faClock} /></span>
            <div>
              <h2 ref={statusHeading} id="placement-status-heading" tabIndex={-1}>
                {t("AI placement draft", "مسودة تحديد المستوى بالذكاء الاصطناعي")}
              </h2>
              <p>{t("You can leave this page. The draft will appear in the assessment library when it’s ready.", "يمكنك مغادرة الصفحة. ستظهر المسودة في مكتبة التقييمات عند اكتمالها.")}</p>
            </div>
            <AdminStatus value="processing" label={generation.status === "queued" ? t("Queued", "قيد الانتظار") : t("Generating", "جارٍ التوليد")} />
          </section>
        ) : data.has_generated_draft ? (
          <section className="placement-generation-state placement-panel" aria-labelledby="placement-ready-heading">
            <span className="placement-state-icon"><Icon icon={faClipboardCheck} /></span>
            <div>
              <h2 id="placement-ready-heading">{t("Placement draft ready", "مسودة تحديد المستوى جاهزة")}</h2>
              <p>{t("Review the questions and answer key before publishing.", "راجع الأسئلة ومفتاح الإجابة قبل النشر.")}</p>
            </div>
            <Link className="btn btn-primary" to={`?path=${path.id}&edit=${generation.quiz_id}`}>{t("Review draft", "مراجعة المسودة")} <Icon icon={faArrowRight} /></Link>
          </section>
        ) : !data.skills.length || !aiConfigured ? (
          <section className="placement-panel placement-unavailable">
            <h2>{t("AI draft generation", "إنشاء مسودة بالذكاء الاصطناعي")}</h2>
            <p>{!data.skills.length ? t("Add required skills in Curriculum to prepare this path for placement.", "أضف المهارات المطلوبة في المنهج لتحضير تقييم تحديد المستوى.")
              : t("AI generation is unavailable. You can add a manual assessment below.", "التوليد بالذكاء الاصطناعي غير متاح. يمكنك إضافة تقييم يدوي أدناه.")}</p>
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
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const resource = useResource(endpoint);
  const paths = resource.data?.paths ?? [];
  const path = paths.find(item => String(item.id) === params.get("path")) ?? paths[0];
  const detail = useResource(path ? `${endpoint}/${path.id}` : null);

  return (
    <div className="placement-workspace">
      <Header title={<><Icon icon={faClipboardCheck} /> {t("Placement assessments", "تقييمات تحديد المستوى")}</>}>
        {t("Assess what learners know before they start a path.", "قيّم معارف المتعلّمين قبل بدء المسار.")}
      </Header>
      <ResourceState resource={resource}>
        {path ? <>
          <PathContext path={path} paths={paths} data={detail.data} onPathChange={id => setParams({ path: id })} />
          <SelectedPath key={path.id} path={path} aiConfigured={resource.data.ai_configured} edit={params.get("edit")} resource={detail} />
        </> : <p className="placement-panel placement-unavailable">{t("Create a learning path in", "أنشئ مسار تعلّم في")} <Link to="/admin/curriculum">{t("Curriculum", "المنهج")}</Link> {t("to add a placement assessment.", "لإضافة تقييم تحديد المستوى.")}</p>}
      </ResourceState>
    </div>
  );
}
