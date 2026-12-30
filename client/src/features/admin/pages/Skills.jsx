import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { faPenToSquare, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Confirm, Header, Icon, Notice } from "../../../components/ui/SharedUi";
import IconPicker from "../../../components/ui/IconPicker";
import TechnologyMark from "../../../components/ui/TechnologyMark";
import AdminPanelHeading from "../components/AdminPanelHeading";
import useAdminPanelFocus from "../hooks/useAdminPanelFocus";
import AdminTable from "../components/AdminTable";
import { adminError, deleteAdmin, getAdmin, getAdminOptions, saveAdmin } from "../services/adminService";

export default function Skills() {
  const { t } = useLanguage();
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
  const { remember, restore } = useAdminPanelFocus();

  useEffect(() => {
    if (!draft) return;
    const controller = new AbortController();
    getAdminOptions("skill-options", controller.signal)
      .then((records) => { if (!controller.signal.aborted) setParents(records); })
      .catch((failure) => { if (!controller.signal.aborted) setError(adminError(failure, t("Unable to load parent skills.", "تعذّر تحميل المهارات الرئيسية."))); });
    return () => controller.abort();
  }, [draft, t]);

  useEffect(() => {
    if (!detailId) return;
    const controller = new AbortController();
    getAdmin(`skills/${detailId}`, { signal: controller.signal })
      .then((record) => { if (!controller.signal.aborted) setDetail(record); })
      .catch((failure) => { if (!controller.signal.aborted) {
        setDetailId(null);
        setError(adminError(failure, t("Unable to load skill details.", "تعذّر تحميل تفاصيل المهارة.")));
      } });
    return () => controller.abort();
  }, [detailId, t]);

  function open(element, record = {}) {
    remember(element);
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

  function closeEditor() {
    setDraft(null);
    setError("");
    restore();
  }

  function closeDetails() {
    setDetail(null);
    setDetailId(null);
    restore();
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
      closeEditor();
      setNotice(t("Skill saved.", "حُفظت المهارة."));
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(adminError(failure, t("Unable to save the skill.", "تعذّر حفظ المهارة.")));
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
      setNotice(t("Skill deleted.", "حُذفت المهارة."));
      setVersion((value) => value + 1);
    } catch (failure) {
      setError(adminError(failure, t("Unable to delete the skill.", "تعذّر حذف المهارة.")));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Header as="h2" title={t("Skill library", "مكتبة المهارات")} action={<button className="btn btn-primary" type="button"
      onClick={(event) => open(event.currentTarget)} disabled={Boolean(draft || deleting)}><Icon icon={faPlus} /> {t("Add skill", "إضافة مهارة")}</button>}>
      {t("Manage reusable skills, their parent groups, and their icons. Assign skills in a learning path.", "أدِر المهارات ومجموعاتها وأيقوناتها، ثم أضفها إلى مسارات التعلّم.")}
    </Header>
    <Notice>{notice}</Notice>
    {!deleting && !draft && <Notice error>{error}</Notice>}
    {draft && <form className="sp-panel sp-form admin-editor" aria-labelledby="admin-skill-form" onSubmit={submit}>
      <AdminPanelHeading id="admin-skill-form" title={draft.id ? t("Edit skill", "تعديل المهارة") : t("Add skill", "إضافة مهارة")} />
      <label>{t("Name", "الاسم")} <input name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={150} disabled={busy} /></label>
      <label>{t("Parent skill", "المهارة الرئيسية")} <select disabled={!parents || busy} name="parent_id" value={parentId} onChange={(event) => setParentId(event.target.value)}>
        <option value="">{parents ? t("None (root skill)", "لا توجد (مهارة رئيسية)") : t("Loading parent skills…", "جارٍ تحميل المهارات الرئيسية…")}</option>
        {parents?.filter(({ id }) => id !== draft.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <IconPicker value={icon} onChange={setIcon} currentIconUrl={draft.icon_url} disabled={busy}
        automaticIcon={<TechnologyMark technology={draft.catalog_key ?? name} name={name} size="sm" />} />
      <Notice error>{error}</Notice>
      <div className="sp-actions admin-form-actions">
        <button className="btn btn-primary" disabled={!parents || busy}>{busy ? t("Saving…", "جارٍ الحفظ…") : t("Save skill", "حفظ المهارة")}</button>
        <button className="btn btn-outline" type="button" disabled={busy} onClick={closeEditor}>{t("Cancel", "إلغاء")}</button>
      </div>
    </form>}
    {detailId && <section className="sp-panel admin-editor" aria-labelledby="admin-skill-details">
      <AdminPanelHeading id="admin-skill-details" title={detail?.name ?? t("Skill details", "تفاصيل المهارة")} onClose={closeDetails} />
      {detail ? <dl>{[[t("Child skills", "المهارات الفرعية"), detail.children], [t("Prerequisites", "المتطلبات السابقة"), detail.prerequisites], [t("Lessons", "الدروس"), detail.lessons], [t("Assessments", "التقييمات"), detail.quizzes]].map(
        ([label, records]) => <div key={label}><dt>{label}</dt><dd>{records.map((record) => record.name ?? record.title).join(t(", ", "، ")) || t("None", "لا يوجد")}</dd></div>,
      )}</dl> : <p role="status">{t("Loading skill details…", "جارٍ تحميل تفاصيل المهارة…")}</p>}
      {detail?.paths.length > 0 && <Link className="admin-curriculum-link" to={`../paths?skill_id=${detail.id}`}>{t("View paths using this skill", "عرض المسارات التي تشمل هذه المهارة")}</Link>}
    </section>}
    <AdminTable resource="skills" title={t("Skills", "المهارات")} columns={[t("Skill", "المهارة"), t("Parent", "المهارة الرئيسية"), t("Paths", "المسارات"), t("Lessons", "الدروس"), t("Assessments", "التقييمات"), t("Actions", "الإجراءات")]}
      version={version} filters={{ level: level || undefined }}
      filterControls={(resetPage) => <label>{t("Level", "المستوى")} <select value={level} onChange={(event) => {
        setLevel(event.target.value);
        resetPage();
      }}><option value="">{t("All skills", "كل المهارات")}</option><option value="root">{t("Root skills", "المهارات الرئيسية")}</option><option value="child">{t("Child skills", "المهارات الفرعية")}</option></select></label>}
      renderRow={(record) => <tr key={record.id}>
        <th scope="row"><TechnologyMark technology={record.catalog_key ?? record.slug} name={record.name} iconUrl={record.icon_url} size="sm" /> {record.name}</th>
        <td>{record.parent?.name ?? "—"}</td>
        <td>{record.paths_count > 0 ? <Link className="admin-curriculum-link" to={`../paths?skill_id=${record.id}`}
          aria-label={t(`${record.paths_count} paths using ${record.name}`, `${record.paths_count} مساراً يشمل ${record.name}`)}>{record.paths_count}</Link> : record.paths_count}</td>
        <td>{record.lessons_count}</td><td>{record.quizzes_count}</td>
        <td><div className="sp-actions">
          <button type="button" aria-label={t(`Details for ${record.name}`, `التفاصيل لمهارة ${record.name}`)} disabled={Boolean(draft || detailId)} onClick={(event) => {
            remember(event.currentTarget);
            setDetail(null);
            setDetailId(record.id);
          }}>{t("Details", "التفاصيل")}</button>
          <button type="button" aria-label={t(`Edit ${record.name}`, `تعديل ${record.name}`)} disabled={Boolean(draft || detailId)} onClick={(event) => open(event.currentTarget, record)}><Icon icon={faPenToSquare} /> {t("Edit", "تعديل")}</button>
          <button type="button" className="btn btn-destructive" aria-label={t(`Delete ${record.name}`, `حذف ${record.name}`)} disabled={Boolean(draft || record.catalog_key)}
            title={record.catalog_key ? "Part of the shared curriculum catalog" : undefined} onClick={() => { setError(""); setDeleting(record); }}>{t("Delete", "حذف")}</button>
        </div></td>
      </tr>} />
    {deleting && <Confirm destructive title={t(`Delete ${deleting.name}?`, `حذف ${deleting.name}؟`)} label={t("Delete skill", "حذف المهارة")} busy={busy}
      onCancel={() => setDeleting(null)} onConfirm={remove}>
      <p>{t("Skills in use must be kept until their dependencies are removed.", "لا يمكن حذف مهارة مستخدمة قبل إزالة ارتباطاتها.")}</p>
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
  </>;
}
