import { useState } from "react";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

function Reviewers({ pathId }) {
  const current = useResource(`/api/admin/paths/${pathId}/instructors`);
  const [search, setSearch] = useState("");
  const users = useResource(
    `/api/admin/reviewer-options?search=${encodeURIComponent(search)}`,
  );
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const ids = selected ?? current.data?.instructors.map((u) => u.id) ?? [];
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put(`/api/admin/paths/${pathId}/instructors`, {
        instructor_ids: ids,
      });
      current.refresh();
      setNotice({ message: "Responsible instructors saved." });
    } catch (failure) {
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ?? "Unable to assign instructors.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save}>
      <h4>Responsible instructors</h4>
      <p>
        Only assigned instructors can view this path’s learner evidence and
        review ideas. A lesson assignment does not grant review access.
      </p>
      <label>
        Find active instructor
        <input
          type="search"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <ResourceState resource={current}>
        <ResourceState resource={users}>
          <fieldset disabled={busy}>
            <legend>Assign reviewers</legend>

            <p>
              Showing up to 50 matches; refine the name to find another
              instructor. Existing selections outside this search are preserved.
            </p>
            {users.data?.data?.map((u) => (
              <label className="sp-check" key={u.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(u.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...ids, u.id]
                        : ids.filter((id) => id !== u.id),
                    )
                  }
                />
                {u.name}
              </label>
            ))}
          </fieldset>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save responsibility"}
          </button>
          <Notice error={notice?.error}>{notice?.message}</Notice>
        </ResourceState>
      </ResourceState>
    </form>
  );
}
export default function Readiness() {
  const [page, setPage] = useState(1);
  const resource = useResource(`/api/admin/paths?page=${page}`);
  return (
    <>
      <header className="product-heading">
        <h2>Curriculum readiness and responsibility</h2>
        <p>
          Published videos do not prove a curriculum is usable. Inspect coverage
          of each required leaf outcome before directing learners here.
        </p>
      </header>
      <ResourceState resource={resource}>
        {resource.data?.data.map((path) => (
          <section className="learning-section" key={path.id}>
            <h3>{path.title}</h3>
            <p>
              {path.coverage.ready_lesson_outcomes} /{" "}
              {path.coverage.required_leaf_count} outcomes with ready lessons ·{" "}
              {path.coverage.placement_ready
                ? "Placement coverage ready"
                : "Placement coverage incomplete"}
            </p>
            <p>
              {path.coverage.curriculum_ready
                ? "Required lesson coverage ready"
                : "Content unavailable or incomplete"}
            </p>
            <details>
              <summary>Missing content and assessment outcomes</summary>
              <div className="skill-table-wrap">
                <table className="skill-table">
                  <thead>
                    <tr>
                      <th>Required outcome</th>
                      <th>Ready lessons</th>
                      <th>Placement coverage</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {path.coverage.outcomes.map((skill) => (
                      <tr key={skill.id}>
                        <th scope="row">{skill.name}</th>
                        <td>{skill.ready_lessons}</td>
                        <td>{skill.has_assessment ? "Covered" : "Missing"}</td>
                        <td>
                          <Link to={`/admin/content?skill_id=${skill.id}`}>
                            Review lessons
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {path.coverage.parent_assignments.length > 0 && (
                <p>
                  Legacy parent assignments need manual review:{" "}
                  {path.coverage.parent_assignments
                    .map((s) => s.name)
                    .join(", ")}
                  . No material has been remapped.
                </p>
              )}
            </details>
            <details>
              <summary>Manage responsible reviewers</summary>
              <Reviewers pathId={path.id} />
            </details>
          </section>
        ))}
        {resource.data?.last_page > 1 && (
          <div className="sp-actions">
            <button
              className="btn btn-outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>
              Page {page} / {resource.data.last_page}
            </span>
            <button
              className="btn btn-outline"
              disabled={page >= resource.data.last_page}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </ResourceState>
    </>
  );
}
