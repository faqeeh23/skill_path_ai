import { useLanguage } from "../../../hooks/useLanguage";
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
  const { t } = useLanguage();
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
      setNotice(draft.id ? t("Career goal updated.", "تم تحديث الهدف المهني.") : t("Career goal added.", "تمت إضافة الهدف المهني."));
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
      <Header as="h2" title={t("Career goals", "الأهداف المهنية")} action={
        <button className="btn btn-primary" type="button" onClick={(event) => openForm(event.currentTarget)} disabled={!goals || Boolean(draft)}>
          <Icon icon={faPlus} /> {t("Add career goal", "إضافة هدف مهني")}
        </button>
      }>
        {t("Define the roles learners can work toward. Each goal can have several learning paths.", "حدّد الوظائف التي يطمح إليها المتعلّمون. يمكن ربط كل هدف بأكثر من مسار تعلّم.")}
      </Header>
      {notice && <p className="sp-notice" role="status">{notice}</p>}
      {deleting && <Confirm destructive title={t(`Delete ${deleting.name}?`, `حذف ${deleting.name}؟`)} label={t("Delete career goal", "حذف الهدف المهني")} busy={saving}
        onCancel={() => { setDeleting(null); setError(""); }} onConfirm={removeGoal}>
        <p>{t("Career goals with associated learning paths are protected.", "لا يمكن حذف هدف مهني مرتبط بمسار تعلّم.")}</p>
        {error && <p className="sp-notice error" role="alert">{error}</p>}
      </Confirm>}
      {draft && (
        <form className="sp-panel sp-form admin-editor" onSubmit={handleSubmit} aria-labelledby="career-goal-form-title">
          <AdminPanelHeading id="career-goal-form-title" title={draft.id ? t("Edit career goal", "تعديل الهدف المهني") : t("Add career goal", "إضافة هدف مهني")} />
          <label>{t("Name", "الاسم")} <input name="name" value={nameInput} onChange={(event) => setNameInput(event.target.value)} maxLength={100} required disabled={saving} /></label>
          <label>{t("Description", "الوصف")} <textarea name="description" value={description} maxLength={16000} onChange={(event) => setDescription(event.target.value)} disabled={saving} /></label>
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
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? t("Saving…", "جارٍ الحفظ…") : t("Save career goal", "حفظ الهدف المهني")}</button>
            <button className="btn btn-outline" type="button" disabled={saving} onClick={closeForm}>{t("Cancel", "إلغاء")}</button>
          </div>
        </form>
      )}
      {loadError ? (
        <AdminFeedback title={t("Couldn’t load career goals", "تعذّر تحميل الأهداف المهنية")} error
          action={<button className="btn btn-outline" type="button" onClick={retryLoad}>{t("Try again", "حاول مجدداً")}</button>}>
          {loadError}
        </AdminFeedback>
      ) : !visibleGoals ? <AdminFeedback title={t("Loading career goals…", "جارٍ تحميل الأهداف المهنية…")} loading /> : (
        <div className="admin-data-view">
          <div className="sp-toolbar admin-record-toolbar">
            <AdminSearch value={search} onChange={setSearch} placeholder={t("Name or description…", "الاسم أو الوصف…")} />
          </div>
          {visibleGoals.length ? (
            <AdminResults title={t("Career goals", "الأهداف المهنية")} summary={t(`${visibleGoals.length} of ${goals.length}`, `${visibleGoals.length} من ${goals.length}`)}
              columns={[t("Name", "الاسم"), t("Description", "الوصف"), t("Paths", "المسارات"), t("Actions", "الإجراءات")]}>
                  {visibleGoals.map((goal) => (
                    <tr key={goal.id}>
                      <th scope="row">
                        <CareerGoalLabel className="career-goal-name" goal={goal} size="sm" fallback={<Icon icon={faCode} />} />
                      </th>
                      <td>{goal.description || "—"}</td>
                      <td><Link className="admin-curriculum-link" to={`../paths?career_goal_id=${goal.id}`}
                        aria-label={t(`${goal.paths_count} ${goal.paths_count === 1 ? "path" : "paths"} for ${goal.name}`, `${goal.paths_count} من المسارات لهدف ${goal.name}`)}>
                        {goal.paths_count} {t(goal.paths_count === 1 ? "path" : "paths", "من المسارات")}
                      </Link></td>
                      <td>
                        <div className="sp-actions">
                        <button type="button" disabled={Boolean(draft)} aria-label={t(`Edit ${goal.name}`, `تعديل ${goal.name}`)}
                          onClick={(event) => openForm(event.currentTarget, goal)}>
                          <Icon icon={faPenToSquare} /> {t("Edit", "تعديل")}
                        </button>
                        <button type="button" disabled={Boolean(draft || goal.paths_count || goal.catalog_key)} className="btn btn-destructive" aria-label={t(`Delete ${goal.name}`, `حذف ${goal.name}`)}
                          title={goal.catalog_key ? "Used by curriculum templates" : undefined}
                          onClick={() => { setError(""); setDeleting(goal); }}>{t("Delete", "حذف")}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </AdminResults>
          ) : <AdminFeedback title={filter ? t("No matching career goals", "لا توجد أهداف مهنية مطابقة") : t("No career goals yet", "لا توجد أهداف مهنية بعد")}
            action={filter && <button type="button" className="btn btn-outline" onClick={() => setSearch("")}>{t("Clear search", "مسح البحث")}</button>} />}
        </div>
      )}
    </>
  );
}
