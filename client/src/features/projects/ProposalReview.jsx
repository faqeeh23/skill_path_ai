import { Notice } from "../../components/ui/SharedUi";
import { StatusPill } from "../learning/components/FeatureUi";
export default function ProposalReview({ project }) {
  const review = project.ai_review;
  if (project.ai_review_status === "queued") return <p role="status">Your idea is queued for AI suggestions. You can leave this page and return later.</p>;
  if (project.ai_review_status === "failed") return <Notice error>AI suggestions could not be completed. Your proposal is saved; submit it again to retry.</Notice>;
  if (!review) return <p>AI suggestions are unavailable for this proposal. Your instructor can still review it.</p>;
  return <section aria-label="AI idea suggestions">
    <h3>AI idea suggestions</h3><StatusPill value={review.recommendation} />
    <p>{review.summary}</p>
    <p>These suggestions assess the idea you described. Instructor feedback appears separately.</p>
    <h4>Skills described</h4><p>{review.covered_skills.map(s => s.name).join(", ") || "No required skills clearly demonstrated yet."}</p>
    <h4>Skills to add</h4><p>{review.missing_skills.map(s => s.name).join(", ") || "All required skills have supporting proposal details."}</p>
    {review.evidence.length > 0 && <details><summary>Details from your proposal</summary><ul>{review.evidence.map(item => <li key={item.skill_id}><strong>{review.covered_skills.find(s => s.id === item.skill_id)?.name}</strong>: “{item.proposal_quote}”</li>)}</ul></details>}
    {review.improvements.length > 0 && <><h4>Suggested improvements</h4><ul>{review.improvements.map((text,i) => <li key={i}>{text}</li>)}</ul></>}
    <h4>Suggested milestones</h4><ol>{review.milestones.map((text,i) => <li key={i}>{text}</li>)}</ol>
  </section>;
}
