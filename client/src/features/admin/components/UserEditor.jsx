import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import { Confirm } from "../../../components/ui/SharedUi";
import AdminPanelHeading from "./AdminPanelHeading";
import { adminError } from "../services/adminService";
import { updateUser } from "../services/userService";

export default function UserEditor({ user, isSelf, onSave, onCancel }) {
  const { t } = useLanguage();
  const roles = { student: t("Student", "طالب"), instructor: t("Instructor", "مدرّس"), admin: t("Admin", "مدير") };
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [active, setActive] = useState(user.is_active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pendingChanges, setPendingChanges] = useState(null);

  async function save(changes) {
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      const updatedUser = await updateUser(user.id, changes);
      onSave(updatedUser);
    } catch (failure) {
      setError(adminError(failure, t("Unable to save account changes. Try again.", "تعذّر حفظ تغييرات الحساب. حاول مجددًا.")));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (saving || pendingChanges) return;
    setError("");
    const changes = {};
    if (name.trim() !== user.name) changes.name = name.trim();
    if (!isSelf && role !== user.role) changes.role = role;
    if (!isSelf && active !== user.is_active) changes.is_active = active;
    if ("role" in changes || "is_active" in changes) {
      setPendingChanges(changes);
    } else if ("name" in changes) {
      void save(changes);
    } else {
      onCancel();
    }
  }

  return (
    <>
    <form className="sp-panel sp-form admin-editor" aria-labelledby="admin-user-editor-title" onSubmit={handleSubmit}>
      <AdminPanelHeading id="admin-user-editor-title" title={t("Edit account", "تعديل الحساب")}><bdi>{user.email}</bdi></AdminPanelHeading>
      <label>
        {t("Display name", "الاسم المعروض")}
        <input name="name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} disabled={saving} />
      </label>
      <label>
        {t("Role", "الدور")}
        <select name="role" value={role} onChange={(event) => setRole(event.target.value)} disabled={saving || isSelf}>
          <option value="student">{roles.student}</option>
          <option value="instructor">{roles.instructor}</option>
          <option value="admin">{roles.admin}</option>
        </select>
      </label>
      <label className="sp-check">
        <input name="is_active" type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} disabled={saving || isSelf} />
        {t("Account active", "الحساب نشط")}
      </label>
      {isSelf && <p>{t("Your role and account status can only be changed by another admin.", "يستطيع مدير آخر فقط تغيير دورك وحالة حسابك.")}</p>}
      {error && !pendingChanges && <p className="sp-notice error" role="alert">{error}</p>}
      <div className="sp-actions admin-form-actions">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? t("Saving…", "جارٍ الحفظ…") : t("Save changes", "حفظ التغييرات")}</button>
        <button className="btn btn-outline" type="button" onClick={onCancel} disabled={saving}>{t("Cancel", "إلغاء")}</button>
      </div>
    </form>
    {pendingChanges && <Confirm title={t("Confirm account changes", "تأكيد تعديلات الحساب")} label={t("Apply changes", "تطبيق التغييرات")} busy={saving}
      onConfirm={() => save(pendingChanges)} onCancel={() => { setError(""); setPendingChanges(null); }}>
      <p><bdi>{user.email}</bdi></p>
      {"role" in pendingChanges && <p>{t("New role", "الدور الجديد")} · {roles[pendingChanges.role]}</p>}
      {"is_active" in pendingChanges && <p>{t("Account status", "حالة الحساب")} · {pendingChanges.is_active ? t("Active", "نشط") : t("Suspended", "موقوف")}</p>}
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
    </>
  );
}
