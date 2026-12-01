import { useState } from "react";
import { Confirm } from "../../../components/ui/SharedUi";
import AdminPanelHeading from "./AdminPanelHeading";
import { adminError } from "../services/adminService";
import { updateUser } from "../services/userService";

export default function UserEditor({ user, isSelf, onSave, onCancel }) {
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
      setError(adminError(failure, "Unable to save account changes. Try again."));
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
      <AdminPanelHeading id="admin-user-editor-title" title="Edit account">{user.email}</AdminPanelHeading>
      <label>
        Display name
        <input name="name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} disabled={saving} />
      </label>
      <label>
        Role
        <select name="role" value={role} onChange={(event) => setRole(event.target.value)} disabled={saving || isSelf}>
          <option value="student">Student</option>
          <option value="instructor">Instructor</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <label className="sp-check">
        <input name="is_active" type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} disabled={saving || isSelf} />
        Account active
      </label>
      {isSelf && <p>Your role and account status can only be changed by another admin.</p>}
      {error && !pendingChanges && <p className="sp-notice error" role="alert">{error}</p>}
      <div className="sp-actions admin-form-actions">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
        <button className="btn btn-outline" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
    {pendingChanges && <Confirm title="Confirm account changes" label="Apply changes" busy={saving}
      onConfirm={() => save(pendingChanges)} onCancel={() => { setError(""); setPendingChanges(null); }}>
      <p>{user.email}</p>
      {"role" in pendingChanges && <p>New role · {pendingChanges.role}</p>}
      {"is_active" in pendingChanges && <p>Account status · {pendingChanges.is_active ? "Active" : "Suspended"}</p>}
      {error && <p className="sp-notice error" role="alert">{error}</p>}
    </Confirm>}
    </>
  );
}
