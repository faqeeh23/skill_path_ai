import { useEffect, useState } from "react";
import { faCode, faPenToSquare, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Link } from "react-router";
import { Confirm, Header, Icon } from "../../../components/ui/SharedUi";
import IconPicker from "../../../components/ui/IconPicker";
import CareerGoalLabel from "../../../components/ui/CareerGoalLabel";
import { AdminFeedback, AdminResults, AdminSearch } from "../components/AdminData";
import AdminPanelHeading from "../components/AdminPanelHeading";
import useAdminPanelFocus from "../hooks/useAdminPanelFocus";
import { createCareerGoal, listCareerGoals, updateCareerGoal } from "../../services/careerGoalService";
import { adminError, deleteAdmin } from "../services/adminService";

const defaultIconSelection = { mode: "keep", key: "", url: null, file: null };
const deviconBase = "https://cdn.jsdelivr.net/npm/devicon@2.18.0/icons/";

function libraryIcons(goal) {
  if (goal.library_icons?.length) return goal.library_icons;
  if (goal.icon_url?.startsWith(deviconBase)) {
    return [{ key: goal.icon_url.slice(deviconBase.length), url: goal.icon_url }];
  }
  return [];
}

export default function CareerGoals() {
  const [goals, setGoals] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(null);
  const [nameInput, setNameInput] = useState("");
  const [description, setDescription] = useState("");
  const [iconSelection, setIconSelection] = useState(defaultIconSelection);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState(null);
  const { remember, restore } = useAdminPanelFocus();

  useEffect(() => {
    const controller = new AbortController();
    listCareerGoals(controller.signal)
      .then((records) => {
        if (!controller.signal.aborted) setGoals(records);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setLoadError(failure.response?.data?.message ?? "Unable to load career goals.");
        }
      });
    return () => controller.abort();
  }, [attempt]);

  async function removeGoal() {
    setSaving(true);
    setError("");
    try {
      await deleteAdmin("career-goals", deleting.id);
      setGoals((items) => items.filter(({ id }) => id !== deleting.id));
      setDeleting(null);
      setNotice("Career goal deleted.");
    } catch (failure) {
      setError(adminError(failure, "Unable to delete the career goal."));
    } finally {
      setSaving(false);
    }
  }

  function retryLoad() {
    setLoadError("");
    setAttempt((previous) => previous + 1);
  }

  function openForm(element, goal = {}) {
    remember(element);
    setNotice("");
    setError("");
    setIconSelection(defaultIconSelection);
    setNameInput(goal.name ?? "");
    setDescription(goal.description ?? "");
    setDraft(goal);
  }

  function closeForm() {
    setDraft(null);
    restore();
    setIconSelection(defaultIconSelection);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");

    const name = nameInput.trim();
    if (!name) {
      setError("Enter a career goal name.");
      return;
    }

    if (iconSelection.mode === "library" && !iconSelection.icons?.length) {
      setError("Please select an SVG icon.");
      return;
    }
    if (iconSelection.mode === "upload" && !iconSelection.file) {
      setError("Please select an image.");
      return;
    }

    setSaving(true);
    try {
      const data = { name, description: description.trim(), iconSelection };
      const goal = draft.id ? await updateCareerGoal(draft.id, data) : await createCareerGoal(data);
      setGoals((previous) => [...previous.filter((item) => item.id !== goal.id), goal]
        .sort((a, b) => a.name.localeCompare(b.name)));
      setSearch("");
      closeForm();
      setNotice(draft.id ? "Career goal updated." : "Career goal added.");
    } catch (failure) {
      const data = failure.response?.data;
      setError(Object.values(data?.errors ?? {})[0]?.[0]
        ?? (failure.response?.status < 500 ? data?.message : null)
        ?? "Unable to save the career goal. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const filter = search.trim().toLowerCase();
  const visibleGoals = goals?.filter((goal) => `${goal.name} ${goal.description ?? ""}`.toLowerCase().includes(filter));

  return (
    <>
      <Header as="h2" title="Career goals" action={
        <button className="btn btn-primary" type="button" onClick={(event) => openForm(event.currentTarget)} disabled={!goals || Boolean(draft)}>
          <Icon icon={faPlus} /> Add career goal
        </button>
      }>
        Define the roles learners can work toward. Each goal can have several learning paths.
      </Header>
      {notice && <p className="sp-notice" role="status">{notice}</p>}
      {deleting && <Confirm destructive title={`Delete ${deleting.name}?`} label="Delete career goal" busy={saving}
        onCancel={() => { setDeleting(null); setError(""); }} onConfirm={removeGoal}>
        <p>Career goals with associated learning paths are protected.</p>
        {error && <p className="sp-notice error" role="alert">{error}</p>}
      </Confirm>}
      {draft && (
        <form className="sp-panel sp-form admin-editor" onSubmit={handleSubmit} aria-labelledby="career-goal-form-title">
          <AdminPanelHeading id="career-goal-form-title" title={draft.id ? "Edit career goal" : "Add career goal"} />
          <label>Name <input name="name" value={nameInput} onChange={(event) => setNameInput(event.target.value)} maxLength={100} required disabled={saving} /></label>
          <label>Description <textarea name="description" value={description} maxLength={16000} onChange={(event) => setDescription(event.target.value)} disabled={saving} /></label>
          <IconPicker
            key={draft.id ?? "create"}
            value={iconSelection}
            onChange={(selection) => { setIconSelection(selection); setError(""); }}
            currentIconUrl={draft.icon_url}
            currentLibraryIcons={libraryIcons(draft)}
            multiple
            disabled={saving}
          />
          {error && <p className="sp-notice error" role="alert">{error}</p>}
          <div className="sp-actions admin-form-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save career goal"}</button>
            <button className="btn btn-outline" type="button" disabled={saving} onClick={closeForm}>Cancel</button>
          </div>
        </form>
      )}
      {loadError ? (
        <AdminFeedback title="Couldn’t load career goals" error
          action={<button className="btn btn-outline" type="button" onClick={retryLoad}>Try again</button>}>
          {loadError}
        </AdminFeedback>
      ) : !visibleGoals ? <AdminFeedback title="Loading career goals…" loading /> : (
        <div className="admin-data-view">
          <div className="sp-toolbar admin-record-toolbar">
            <AdminSearch value={search} onChange={setSearch} placeholder="Name or description…" />
          </div>
          {visibleGoals.length ? (
            <AdminResults title="Career goals" summary={`${visibleGoals.length} of ${goals.length}`}
              columns={["Name", "Description", "Paths", "Actions"]}>
                  {visibleGoals.map((goal) => (
                    <tr key={goal.id}>
                      <th scope="row">
                        <CareerGoalLabel className="career-goal-name" goal={goal} size="sm" fallback={<Icon icon={faCode} />} />
                      </th>
                      <td>{goal.description || "—"}</td>
                      <td><Link className="admin-curriculum-link" to={`../paths?career_goal_id=${goal.id}`}
                        aria-label={`View paths for ${goal.name}`}>
                        {goal.paths_count} {goal.paths_count === 1 ? "path" : "paths"}
                      </Link></td>
                      <td>
                        <div className="sp-actions">
                        <button type="button" disabled={Boolean(draft)} aria-label={`Edit ${goal.name}`}
                          onClick={(event) => openForm(event.currentTarget, goal)}>
                          <Icon icon={faPenToSquare} /> Edit
                        </button>
                        <button type="button" disabled={Boolean(draft || goal.paths_count || goal.catalog_key)} className="btn btn-destructive" aria-label={`Delete ${goal.name}`}
                          title={goal.catalog_key ? "Used by curriculum templates" : undefined}
                          onClick={() => { setError(""); setDeleting(goal); }}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </AdminResults>
          ) : <AdminFeedback title={filter ? "No matching career goals" : "No career goals yet"}
            action={filter && <button type="button" className="btn btn-outline" onClick={() => setSearch("")}>Clear search</button>} />}
        </div>
      )}
    </>
  );
}
