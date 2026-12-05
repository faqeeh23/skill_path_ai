import { Link } from "react-router";
export default function ServiceInformation({ privacy = false }) {
  return (
    <article className="sp-public sp-narrow">
      <header className="product-heading">
        <h1>
          {privacy ? "Privacy information" : "Learning service information"}
        </h1>
        <p>
          Current application behavior. Formal legal policies require owner
          review and are not presented as approved terms here.
        </p>
      </header>
      {privacy ? (
        <>
          <h2>Information used by your workspace</h2>
          <p>
            Your account, selected curricula, lesson progress, assessment
            answers and skill evidence support the learning journey. Tutor
            conversations and source citations are saved so you can return to
            them. Project ideas and instructor feedback are saved with revision
            context.
          </p>
          <h2>AI processing</h2>
          <p>
            Questions and relevant learning context are passed through the
            application’s configured AI service. Project suggestions are paused
            until the project outcome scope is approved. Do not submit
            credentials or sensitive personal information in questions or
            proposals.
          </p>
          <h2>Learning notifications</h2>
          <p>
            You can choose whether to receive new learning updates in account
            settings. This preference does not delete previous records.
          </p>
          <p>
            Retention periods, data-rights contacts and formal privacy terms
            need an owner-approved policy before a public launch.
          </p>
        </>
      ) : (
        <>
          <h2>What the platform does</h2>
          <p>
            Placement measures previously unassessed skills. Your recorded
            evidence shapes available lesson recommendations. Checkpoints update
            skill evidence and may require additional practice.
          </p>
          <h2>AI and human feedback</h2>
          <p>
            AI explanations can be incorrect. Citations identify lesson sources
            where available. Your instructor reviews project ideas; approval
            does not mean code was inspected or executed.
          </p>
          <h2>Availability</h2>
          <p>
            Some curricula may lack published lessons or assessments. The
            platform shows their readiness. A limited card-free trial and
            monthly Pro subscriptions are available in Stripe Test Mode; no real
            charges. Program completion criteria have not been approved.
          </p>
        </>
      )}
      <div className="sp-actions">
        <Link to={privacy ? "/service-information" : "/privacy-information"}>
          {privacy ? "Service information" : "Privacy information"}
        </Link>
        <Link to="/register">Return to registration</Link>
      </div>
    </article>
  );
}
