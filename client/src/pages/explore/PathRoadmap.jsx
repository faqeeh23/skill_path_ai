import { useLanguage } from "../../hooks/useLanguage";
import { useState } from "react";
import { faChevronDown, faDiagramProject, faListUl } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "../../components/ui/SharedUi";
import TechnologyMark from "../../components/ui/TechnologyMark";

const skillPreviewCount = 6;

function stageId(stage) {
  return `path-module-${stage.skills[0].id}`;
}

export default function PathRoadmap({ modules, hasSequence }) {
  const { t } = useLanguage();
  const [mode, setMode] = useState("map");
  const [expandedStages, setExpandedStages] = useState(() => new Set());
  const groupLabel = hasSequence ? t("Modules", "الوحدات") : t("Skill groups", "مجموعات المهارات");
  const hasMoreSkills = modules.some(({ skills }) => skills.length > skillPreviewCount);
  const showMapHint = mode === "map" && hasMoreSkills;

  function toggleStage(id) {
    setExpandedStages((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function goToStage(id) {
    if (mode === "list" && !expandedStages.has(id)) {
      setExpandedStages((current) => new Set(current).add(id));
    }
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="path-roadmap" aria-labelledby="path-roadmap">
      <header className="path-roadmap-header">
        <div>
          <h2 id="path-roadmap" tabIndex={-1}>{t("Learning roadmap", "خريطة التعلّم")}</h2>
          {showMapHint && <p>{t(`Select a ${hasSequence ? "module number" : "node"} with a + to reveal more skills.`, "اضغط على علامة + لعرض المزيد من المهارات.")}</p>}
        </div>
        <div className="path-roadmap-switch" role="group" aria-label={t("Roadmap view", "طريقة عرض الخريطة")}>
          <button type="button" aria-pressed={mode === "map"} onClick={() => setMode("map")}><Icon icon={faDiagramProject} /> {t("Map", "خريطة")}</button>
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}><Icon icon={faListUl} /> {t("List", "قائمة")}</button>
        </div>
      </header>

      <div className="path-roadmap-layout">
        {modules.length > 1 && <nav className="path-roadmap-index" aria-label={groupLabel}>
          <h3>{groupLabel}</h3>
          <ol>
            {modules.map((stage, index) => (
              <li key={stageId(stage)}>
                <button type="button" onClick={() => goToStage(stageId(stage))}>
                  {hasSequence && <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>}
                  {stage.title}
                </button>
              </li>
            ))}
          </ol>
          <label className="path-roadmap-jump">
            {hasSequence ? t("Jump to a module", "انتقل إلى وحدة") : t("Jump to a skill group", "انتقل إلى مجموعة مهارات")}
            <select defaultValue="" onChange={(event) => {
              const id = event.currentTarget.value;
              if (id) goToStage(id);
              event.currentTarget.value = "";
            }}>
              <option value="">{t("Choose a topic", "اختر موضوعًا")}</option>
              {modules.map((stage) => <option key={stageId(stage)} value={stageId(stage)}>{stage.title}</option>)}
            </select>
          </label>
        </nav>}

        <div className={`path-roadmap-board path-roadmap-board--${mode}`}>
          {hasSequence && mode === "map" && <span className="path-roadmap-terminal">{t("Start", "البداية")}</span>}
          <ol className="path-roadmap-stages" role="list">
            {modules.map((stage, index) => {
              const id = stageId(stage);
              return <RoadmapStage key={id} id={id} stage={stage} number={hasSequence ? index + 1 : null}
                mode={mode} expanded={expandedStages.has(id)} onToggle={() => toggleStage(id)} />;
            })}
          </ol>
          {hasSequence && mode === "map" && <span className="path-roadmap-terminal">{t("End", "النهاية")}</span>}
        </div>
      </div>
    </section>
  );
}

function RoadmapStage({ id, stage, number, mode, expanded, onToggle }) {
  const { t } = useLanguage();
  const panelId = `${id}-skills`;
  const skillCount = t(`${stage.skills.length} ${stage.skills.length === 1 ? "skill" : "skills"}`, `عدد المهارات ${stage.skills.length}`);
  const toggleProps = {
    type: "button",
    "aria-expanded": expanded,
    "aria-controls": panelId,
    onClick: onToggle,
  };

  if (mode === "list") {
    return (
      <li className="path-roadmap-stage">
        <h3 className="path-roadmap-list-heading">
          <button className="path-roadmap-list-toggle" id={id} {...toggleProps}
            aria-labelledby={`${id}-title`} aria-describedby={`${id}-count`}>
            {number !== null && <span className="path-roadmap-list-number" aria-hidden="true">
              {String(number).padStart(2, "0")}
            </span>}
            <span className="path-roadmap-list-title" id={`${id}-title`}>
              <StageIcons roots={stage.roots} />
              {stage.title}
            </span>
            <span className="path-roadmap-list-count" id={`${id}-count`}>{skillCount}</span>
            <Icon icon={faChevronDown} />
          </button>
        </h3>
        <div className="path-roadmap-list-content" id={panelId} hidden={!expanded}>
          {expanded && <SkillList skills={stage.skills} />}
        </div>
      </li>
    );
  }

  const preview = stage.skills.slice(0, skillPreviewCount);
  const remaining = stage.skills.slice(preview.length);

  return (
    <li className="path-roadmap-stage">
      <div className="path-roadmap-stage-heading">
        <h3 id={id} tabIndex={-1}>
          <StageIcons roots={stage.roots} />
          {stage.title}
        </h3>
        <p>{remaining.length > 0 && !expanded ? t(`${preview.length} of ${skillCount} shown`, `نعرض ${preview.length} من أصل ${stage.skills.length}`) : skillCount}</p>
      </div>
      {remaining.length > 0 ? (
        <button className="path-roadmap-node" {...toggleProps}
          aria-label={t(`${expanded ? "Show fewer skills" : "Show all skills"} for ${stage.title}`, `${expanded ? "عرض مهارات أقل" : "عرض جميع المهارات"} في ${stage.title}`)}>
          {number ?? "•"}<span className="path-roadmap-node-toggle" aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
      ) : <span className="path-roadmap-node" aria-hidden="true">{number}</span>}
      <div className="path-roadmap-branch">
        <BranchLines count={preview.length} />
        <SkillList skills={preview} />
      </div>
      {remaining.length > 0 && <div className="path-roadmap-more" id={panelId} hidden={!expanded}>
        {expanded && <SkillList skills={remaining} />}
      </div>}
    </li>
  );
}

function StageIcons({ roots }) {
  return (
    <span className="path-roadmap-stage-icons">
      {roots.map((skill) => (
        <TechnologyMark key={skill.id} technology={skill.catalog_key ?? skill.slug} name={skill.name}
          iconUrl={skill.icon_url} size="xs" />
      ))}
    </span>
  );
}

function SkillList({ skills }) {
  const { t } = useLanguage();
  return <ul className="path-roadmap-skills" role="list">
    {skills.map((skill) => (
      <li key={skill.id}>
        <span>{skill.name}</span>
        {skill.is_required === false && <span className="path-roadmap-optional">{t("Optional", "اختيارية")}</span>}
      </li>
    ))}
  </ul>;
}

function BranchLines({ count }) {
  return (
    <svg className="path-roadmap-branches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const end = (index + 0.5) * 100 / count;
        return <path key={index} d={`M0 50 C 46 50, 55 ${end}, 100 ${end}`} vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}
