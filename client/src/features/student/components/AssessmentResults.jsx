import { motion } from "motion/react";
import useReducedMotion from "../../../hooks/useReducedMotion";
import { Ring } from "../../../components/ui/WorkspacePrimitives";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";

const percent = (value) =>
  value == null ? "Not assessed" : `${Math.round(value * 100)}%`;

export default function AssessmentResults({ result, onBack, purpose }) {
  const resource = useResource(purpose === "placement" ? "/api/student/journey" : null);
  const reduced = useReducedMotion();
  const next = resource.data?.journey;
  return (
    <motion.section className="learning-section assessment-results" initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <h1>
        {result.expired
          ? "Time ended — saved answers submitted"
          : "Assessment submitted"}
      </h1>
      {result.score != null && <Ring value={Math.round(result.score * 100)} />}
      <p>
        {percent(result.score)} · {result.earned} of {result.total} weighted
        points.
      </p>
      {result.expired && (
        <p>
          Only answers saved before the server deadline were scored. This
          attempt counts toward the limit.
        </p>
      )}
      {result.skill_changes?.length > 0 && (
        <div className="skill-table-wrap">
          <table className="skill-table">
            <caption>
              How this assessment changed your evidence. A result is not an
              implementation certificate.
            </caption>
            <thead>
              <tr>
                <th>Skill</th>
                <th>Before</th>
                <th>Measured / after EMA</th>
                <th>Target / remaining gap</th>
              </tr>
            </thead>
            <tbody>
              {result.skill_changes.map((skill, index) => (
                <motion.tr key={skill.skill_id}
                  className={skill.target != null && (skill.previous ?? 0) < skill.target && skill.mastery_after >= skill.target ? "gainedTile" : undefined}
                  initial={reduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : .13 * Math.min(index, 7) }}>
                  <th scope="row">{skill.name ?? `Skill ${skill.skill_id}`}</th>
                  <td>{percent(skill.previous)}</td>
                  <td>
                    {percent(skill.measured)} / {percent(skill.mastery_after)}
                  </td>
                  <td>
                    {percent(skill.target)} /{" "}
                    {skill.gap_after == null
                      ? "No path target"
                      : `${Math.round(skill.gap_after * 100)} points`}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="sp-actions">
        {next?.step === "placement" && (
          <Link className="btn btn-primary" to={next.href}>Continue placement</Link>
        )}
        {next?.step === "missing_placement" && (
          <Link className="btn btn-outline" to={next.href}>Explore another path</Link>
        )}
        <Link className="btn btn-accent" to="/dashboard/skills">
          Review skill analysis
        </Link>
        <Link className="btn btn-outline" to="/dashboard/path">
          See updated recommendations
        </Link>
        <button className="btn btn-ghost" onClick={onBack}>
          Assessment history
        </button>
      </div>
      {next?.step === "missing_placement" && <p className="learner-inline-note">{next.detail}</p>}
    </motion.section>
  );
}
