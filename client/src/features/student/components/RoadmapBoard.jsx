import { useLanguage } from "../../../hooks/useLanguage.js";
import { useRef, useState, useSyncExternalStore } from "react";
import { motion, useMotionValue } from "motion/react";
import useReducedMotion from "../../../hooks/useReducedMotion";
import { Check, Layers, Maximize, Minus, Plus } from "lucide-react";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import { Dialog } from "../../../components/ui/WorkspacePrimitives";
import "./RoadmapBoard.css";

const mobileQuery = "(max-width: 759px)";
function subscribe(update) {
  const media = matchMedia(mobileQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

const pageSize = 8;


export default function RoadmapBoard({ stages, renderSkill }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(0);
  const groups = [...stages].flatMap(([stage, skills]) =>
    Array.from({ length: Math.ceil(skills.length / pageSize) }, (_, i) => ({
      label: stage + (skills.length > pageSize ? " · " + (i + 1) : ""),
      skills: skills.slice(i * pageSize, (i + 1) * pageSize),
    })));
  if (!groups.length) return null;
  const selected = Math.min(page, groups.length - 1);
  const group = groups[selected];
  return <div className="roadmapCanvas">
    <label className="learner-field">{t("Stage", "المرحلة")}
      <select value={selected} onChange={event => setPage(Number(event.target.value))}>
        {groups.map(({ label }, i) => <option key={i} value={i}>{label}</option>)}
      </select>
    </label>
    <MapBoard key={group.skills.map(skill => skill.id).join("-")} outcomes={group.skills} renderSkill={renderSkill} />
  </div>;
}

function MapBoard({ outcomes, renderSkill }) {
  const { t } = useLanguage();
  const states = { mastered: t("Target reached", "تحقق الهدف"), below_target: t("Below target", "دون الهدف"), unassessed: t("Not assessed", "لم تُقيّم بعد") };
  const mobile = useSyncExternalStore(subscribe, () => matchMedia(mobileQuery).matches, () => false);
  const paused = useReducedMotion();
  const learned = outcomes.filter(skill => skill.state === "mastered");
  const next = outcomes.find(skill => skill.state !== "mastered");
  const [focused, setFocused] = useState(learned.length >= 3 && !!next);
  const [selectedId, setSelectedId] = useState(null);
  const pick = outcomes.find(skill => skill.id === selectedId);
  const [zoom, setZoom] = useState(1);
  const xPan = useMotionValue(0);
  const yPan = useMotionValue(0);
  const origin = useRef(null);
  const moved = useRef(false);
  const skills = focused && next ? outcomes.filter(skill => skill.state !== "mastered") : outcomes;
  const width = mobile ? 310 : 900
  const height = mobile ? skills.length * 108 + 16 : 460
  const coords = skills.map((s, i) => {
    if (mobile) return [155, 60 + i * 108]
    const count = skills.length
    if (count <= 4)
      return [
        450 +
          (i - (count - 1) / 2) * Math.min(238, 665 / Math.max(1, count - 1)),
        height / 2,
      ]
    const top = Math.ceil(count / 2)
    if (i < top) return [112 + (i * 676) / (top - 1), height * 0.25]
    return [788 - ((i - top) * 676) / (count - top - 1), height * 0.75]
  })
  function drag(e) {
    if (!origin.current) return
    const dx = e.clientX - origin.current.x,
      dy = e.clientY - origin.current.y
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      moved.current = true
      if (!e.currentTarget.hasPointerCapture(e.pointerId))
        e.currentTarget.setPointerCapture(e.pointerId)
      xPan.set(origin.current.pan.x + dx)
      yPan.set(origin.current.pan.y + dy)
    }
  }
  function reset() {
    setZoom(1)
    xPan.set(0)
    yPan.set(0)
  }

  function tone(skill) {
    if (skill.state === "mastered") return "master";
    return skill === next ? "current" : "locked";
  }
  const links = skills.slice(1).map((s, i) => [i, i + 1])

  // Show actual prerequisite branches in addition to the stage reading order.
  if (!mobile) skills.forEach((skill, index) => {
    for (const required of skill.prerequisites) {
      const from = skills.findIndex(item => item.id === required.id);
      if (from !== -1 && Math.abs(from - index) > 1) links.push([from, index]);
    }
  });
  const start = coords[0][0]
  const entryLine =
    start === 450
      ? 'M450 0 V' + height / 2
      : 'M450 0 V60 Q450 80 430 80 H' +
        (start + 20) +
        ' Q' +
        start +
        ' 80 ' +
        start +
        ' 100 V' +
        height / 2
  return (
    <>
      {learned.length > 0 && next && (
        <div className="between wraprow">
          <div className="pathSummary">
            {focused &&
              learned.map((s, i) => (
                <motion.button
                  onClick={() => setSelectedId(s.id)}
                  className="option"
                  key={s.id}
                  initial={paused ? false : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <Check size={16} />{s.name}
                </motion.button>
              ))}
          </div>
          <button
            className="progressToggle"
            aria-pressed={focused}
            onClick={() => {
              setFocused(!focused)
              reset()
            }}
          >
            <Layers size={17} />
            {focused ? t("Show full roadmap", "عرض خريطة المسار كاملة") : t("Focus on remaining skills", "التركيز على المهارات المتبقية")}
          </button>
        </div>
      )}
      <div className="board">
        <div className="zoom">
          <button
            className="icon"
            title={t("Zoom out", "تصغير")}
            aria-label={t("Zoom out", "تصغير")}
            disabled={zoom <= 0.65}
            onClick={() => setZoom(Math.max(0.65, zoom - 0.15))}
          >
            <Minus />
          </button>
          <button
            title={t("Reset view", "إعادة ضبط العرض")}
            aria-label={t("Reset view", "إعادة ضبط العرض")}
            className="icon"
            onClick={reset}
          >
            <Maximize />
          </button>
          <button
            title={t("Zoom in", "تكبير")}
            aria-label={t("Zoom in", "تكبير")}
            disabled={zoom >= 2}
            className="icon"
            onClick={() => setZoom(Math.min(2, zoom + 0.15))}
          >
            <Plus />
          </button>
        </div>
        <div
          className="drag"
          style={{
            height: mobile ? height : undefined,
            touchAction: mobile && zoom === 1 ? 'pan-y' : 'none',
          }}
          onPointerDown={(e) => {
            moved.current = false
            origin.current = { x: e.clientX, y: e.clientY, pan: { x: xPan.get(), y: yPan.get() } }
          }}
          onPointerMove={drag}
          onPointerUp={() => (origin.current = null)}
          onPointerCancel={() => (origin.current = null)}
        >
          <motion.div className="network" style={{ x: xPan, y: yPan, scale: zoom }}>
            <svg
              viewBox={'0 0 ' + width + ' ' + height}
              preserveAspectRatio="none"
              width="100%"
              height="100%"
              aria-hidden="true"
            >
              {focused && !mobile && (
                <g>
                  <path
                    d={entryLine}
                    fill="none"
                    stroke="var(--success)"
                    strokeOpacity=".65"
                    strokeWidth="2"
                  />
                  {!paused && (
                    <path
                      d={entryLine}
                      pathLength="100"
                      strokeDasharray="4 96"
                      className="beam"
                      strokeLinecap="round"
                      fill="none"
                      stroke="var(--success)"
                      strokeWidth="5"
                    />
                  )}
                </g>
              )}
              {links.map(([a, b], i) => {
                const [x, y] = coords[a],
                  [u, v] = coords[b]
                const branch = b - a > 1,
                  d =
                    'M' +
                    x +
                    ' ' +
                    y +
                    (branch
                      ? ' C' +
                        x +
                        ' ' +
                        height * 0.6 +
                        ' ' +
                        u +
                        ' ' +
                        height * 0.4 +
                        ' ' +
                        u +
                        ' ' +
                        v
                      : ' L' + u + ' ' + v)
                const mastered = tone(skills[a]) === 'master'
                return (
                  <g key={i}>
                    <path
                      d={d}
                      stroke="var(--line)"
                      strokeWidth="4"
                      fill="none"
                    />
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={mastered ? 'var(--success)' : 'var(--accent)'}
                      strokeWidth="2"
                      initial={paused ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.65, delay: i * 0.08 }}
                      opacity={mastered ? 1 : 0.5}
                    />
                    {mastered && !paused && (
                      <path
                        className="beam"
                        d={d}
                        fill="none"
                        pathLength={100}
                        stroke={'var(--yellow)'}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray="5 95"
                      />
                    )}
                  </g>
                )
              })}
            </svg>
            {skills.map((s, i) => {
              const state = tone(s)
              return (
                <div
                  className="positioner"
                  key={s.id}
                  style={{
                    left: (100 * coords[i][0]) / width + '%',
                    top: (100 * coords[i][1]) / height + '%',
                  }}
                >
                  <motion.button
                    initial={paused ? false : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", delay: paused ? 0 : i * 0.08 }}
                    onClick={event => { if (!moved.current || event.detail === 0) setSelectedId(s.id); }}
                    aria-haspopup="dialog"
                    className={"skillNode " + state} title={s.name}>
                    <TechnologyMark technology={s.catalog_key ?? s.slug} name={s.name} iconUrl={s.icon_url} />
                    <span><b>{s.name}</b><small>{states[s.state]}</small></span>
                    {state === "master" && <Check size={17} />}
                  </motion.button>
                </div>
              )
            })}
          </motion.div>
        </div>
      </div>
      {pick && <Dialog title={pick.name} close={() => setSelectedId(null)}>
        <ul className="mapSelection learner-stage">{renderSkill(pick)}</ul>
      </Dialog>}
    </>
  );
}
