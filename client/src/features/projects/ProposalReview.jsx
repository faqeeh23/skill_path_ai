export default function ProposalReview({ project }) {
  const review = project.ai_review;
  if (project.ai_review_status === "queued")
    return (
      <section className="learning-section" role="status">
        <h3>AI suggestions</h3>
        <p>
          Suggestions are queued for this revision. You can leave and return
          later.
        </p>
      </section>
    );
  if (project.ai_review_status === "unavailable")
    return (
      <section className="learning-section">
        <h3>AI suggestions paused</h3>
        <p>
          {review?.error ??
            "Project-specific outcomes have not been approved yet. Your instructor can review this idea."}
        </p>
      </section>
    );
  if (project.ai_review_status === "failed")
    return (
      <section className="learning-section">
        <h3>AI suggestions unavailable</h3>
        <p>
          The idea is saved for instructor review. A new revision can request
          suggestions when the service and outcome policy are available.
        </p>
      </section>
    );
  if (!review?.covered_skills || !review?.missing_skills)
    return (
      <p>
        No validated AI suggestions for this revision. Instructor feedback
        appears separately.
      </p>
    );
  return (
    <section className="learning-section" aria-label="AI idea suggestions">
      <h3>AI suggestions for revision {project.proposal_revision}</h3>
      <p>{review.summary}</p>
      <p>
        These suggestions describe your proposal only. The instructor makes the
        decision.
      </p>
      <h4>Outcomes supported by quoted details</h4>
      <ul>
        {review.covered_skills.map((skill) => (
          <li key={skill.id}>{skill.name}</li>
        ))}
      </ul>
      <h4>Outcomes needing more detail</h4>
      {review.missing_skills.length ? (
        <ul>
          {review.missing_skills.map((skill) => (
            <li key={skill.id}>{skill.name}</li>
          ))}
        </ul>
      ) : (
        <p>
          No missing outcomes in the approved review scope; human review is
          still required.
        </p>
      )}
      <h4>Supporting proposal evidence</h4>
      <ul>
        {review.evidence?.map((item) => (
          <li key={item.skill_id}>
            <q>{item.proposal_quote}</q>
          </li>
        ))}
      </ul>
      <h4>Suggested next changes</h4>
      <ul>
        {review.improvements?.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
      <h4>Suggested milestones</h4>
      <ol>
        {review.milestones?.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ol>
      <p>{review.consistency_note}</p>
    </section>
  );
}
