import { useEffect, useState } from "react";
import { faCode, faPenToSquare, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Header, Icon, Notice } from "../../../components/ui/SharedUi";
import IconPicker from "../../../components/ui/IconPicker";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import AdminTable from "../components/AdminTable";
import { adminError, deleteAdmin, getAdmin, getAdminOptions, saveAdmin } from "../services/adminService";

export default function Skills() {
  const [level, setLevel] = useState("");
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [parents, setParents] = useState(null);
  const [icon, setIcon] = useState({ mode: "keep" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    if (!draft) return;
    const controller = new AbortController();
    getAdminOptions("skill-options", controller.signal)
      .then((records) => { if (!controller.signal.aborted) setParents(records); })
      .catch((failure) => { if (!controller.signal.aborted) setError(adminError(failure, "Unable to load parent skills.")); });
    return () => controller.abort();
  }, [draft]);

  useEffect(() => {
    if (!detailId) return;
    const controller = new AbortController();
    getAdmin(`skills/${detailId}`, { signal: controller.signal })
      .then((record) => { if (!controller.signal.aborted) setDetail(record); })
      .catch((failure) => { if (!controller.signal.aborted) {
        setDetailId(null);
        setError(adminError(failure, "Unable to load skill details."));
      } });
    return () => controller.abort();
  }, [detailId]);

  function open(record = {}) {
    setError("");
    setNotice("");
    setParents(null);
    setIcon({ mode: "keep" });
    setName(record.name ?? "");
    setParentId(record.parent_id ?? "");
    setDetail(null);
    setDetailId(null);
    setDraft(record);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    fields.set("icon_mode", icon.mode);
    if (icon.key) fields.set("icon_key", icon.key);
    if (icon.file) fields.set("icon", icon.file);
    setBusy(true);
    setError("");
    try {
      await saveAdmin("skills", draft.id, fields);
      setDraft(null);
      setNotice("Skill saved.");
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(adminError(failure, "Unable to save the skill."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteAdmin("skills", deleting.id);
      setDeleting(null);
      setDetailId(null);
      setDetail(null);
      setNotice("Skill deleted.");
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(adminError(failure, "Unable to delete the skill."));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Header title={<><Icon icon={faCode} /> Skills</>} action={<button className="btn btn-primary" type="button"
      onClick={() => open()} disabled={Boolean(draft || deleting)}><Icon icon={faPlus} /> Add skill</button>}>
      Manage the skills and technology logos used by learning paths.
    </Header>
    <Notice>{notice}</Notice>
    {!deleting && !draft && <Notice error>{error}</Notice>}
    {draft && <form className="sp-panel sp-form" onSubmit={submit}>
      <h2>{draft.id ? "Edit skill" : "Add skill"}</h2>
      <label>Name <input name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={150} disabled={busy} /></label>
      <label>Parent skill <select disabled={!parents || busy} name="parent_id" value={parentId} onChange={(event) => setParentId(event.target.value)}>
        <option value="">{parents ? "None (root skill)" : "Loading parent skills…"}</option>
        {parents?.filter(({ id }) => id !== draft.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <IconPicker value={icon} onChange={setIcon} currentIconUrl={draft.icon_url} disabled={busy} />
      <Notice error>{error}</Notice>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={!parents || busy}>{busy ? "Saving…" : "Save skill"}</button>
        <button className="btn btn-outline" type="button" disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Cancel</button>
      </div>
    </form>}
    {detailId && <section className="sp-panel">
      <div className="sp-actions"><h2>{detail?.name ?? "Skill details"}</h2>
        <button type="button" onClick={() => { setDetail(null); setDetailId(null); }}>Close details</button></div>
      {detail ? <dl>{[["Child skills", detail.children], ["Prerequisites", detail.prerequisites], ["Learning paths", detail.paths], ["Lessons", detail.lessons], ["Assessments", detail.quizzes]].map(
        ([label, records]) => <div key={label}><dt>{label}</dt><dd>{records.map((record) => record.name ?? record.title).join(", ") || "None"}</dd></div>,
      )}</dl> : <p role="status">Loading skill details…</p>}
    </section>}
    <AdminTable resource="skills" title="Skills" columns={["Skill", "Parent", "Paths", "Lessons", "Assessments", "Actions"]}
      version={version} filters={{ level: level || undefined }}
      filterControls={(resetPage) => <label>Level <select value={level} onChange={(event) => {
        setLevel(event.target.value);
        resetPage();
      }}><option value="">All skills</option><option value="root">Root skills</option><option value="child">Child skills</option></select></label>}
      renderRow={(record) => <tr key={record.id}>
        <th scope="row"><TechnologyMark technology={record.slug} name={record.name} iconUrl={record.icon_url} size="sm" /> {record.name}</th>
        <td>{record.parent?.name ?? "—"}</td><td>{record.paths_count}</td><td>{record.lessons_count}</td><td>{record.quizzes_count}</td>
        <td><div className="sp-actions">
          <button type="button" aria-label={`View ${record.name}`} onClick={() => {
            if (detailId === record.id) return;
            setDetail(null);
            setDetailId(record.id);
          }}>Details</button>
          <button type="button" aria-label={`Edit ${record.name}`} disabled={Boolean(draft)} onClick={() => open(record)}><Icon icon={faPenToSquare} /> Edit</button>
          <button type="button" aria-label={`Delete ${record.name}`} disabled={Boolean(draft || record.catalog_key)}
            title={record.catalog_key ? "Part of the shared curriculum catalog" : undefined} onClick={() => { setError(""); setDeleting(record); }}>Delete</button>
        </div></td>
      </tr>} />
    {deleting && <Confirm title={`Delete ${deleting.name}?`} label="Delete skill" busy={busy}
      onCancel={() => setDeleting(null)} onConfirm={remove}>
      <p>Skills in use must be kept until their dependencies are removed.</p>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
  </>;
}
