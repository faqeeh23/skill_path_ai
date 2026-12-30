import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Notice } from "../../../components/ui/SharedUi";
import { AdminFeedback } from "./AdminData";
import AdminPanelHeading from "./AdminPanelHeading";
import { adminError, getAdminOptions, saveAdmin } from "../services/adminService";

export default function RecordForm({ resource, noun, record, fields, extra, toPayload, canSubmit, onCancel, onSaved }) {
  const { t } = useLanguage();
  const [values, setValues] = useState(record);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);
  const errorSummary = useRef(null);
  const headingId = useId();
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isEditing = Boolean(record.id);
  const activeFields = useMemo(() => fields.filter(({ createOnly, editOnly }) =>
    isEditing ? !createOnly : !editOnly,
  ), [fields, isEditing]);
  const saveDisabled = busy || !options || canSubmit?.(values, record) === false;

  useEffect(() => {
    const controller = new AbortController();
    const lookups = activeFields.filter(({ resource: lookup }) => lookup);
    Promise.all(lookups.map(async ({ name, resource: lookup, filters }) => [
      name,
      await getAdminOptions(lookup, controller.signal, filters),
    ]))
      .then((data) => { if (!controller.signal.aborted) setOptions(Object.fromEntries(data)); })
      .catch((failure) => { if (!controller.signal.aborted) setError(adminError(failure, t("Unable to load form choices.", "تعذّر تحميل خيارات النموذج."))); });
    return () => controller.abort();
  }, [activeFields, attempt, t]);

  useEffect(() => {
    if (!error) return;
    const first = formRef.current?.querySelector('[aria-invalid="true"]');
    (first ?? errorSummary.current)?.focus();
  }, [error]);

  function update(patch) {
    setValues((previous) => ({ ...previous, ...patch }));
    setFieldErrors((previous) => {
      if (!Object.keys(previous).some((field) => field in patch)) return previous;
      return Object.fromEntries(Object.entries(previous).filter(([field]) => !(field in patch)));
    });
  }

  function change(name, value) {
    update({ [name]: value });
  }

  async function submit(event) {
    event.preventDefault();
    if (saveDisabled) return;
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const data = Object.fromEntries(activeFields
        .filter(({ type }) => type !== "hidden")
        .map(({ name, type, initial }) => [
          name,
          type === "checkbox" ? Boolean(values[name] ?? initial) : (values[name] ?? initial ?? ""),
        ]));
      await saveAdmin(resource, record.id, toPayload ? toPayload(data, values) : data);
      onSaved();
    } catch (failure) {
      setFieldErrors(failure.response?.data?.errors ?? {});
      setError(adminError(failure, t(`Unable to save the ${noun}.`, `تعذّر حفظ ${noun}.`)));
    } finally {
      setBusy(false);
    }
  }

  function revealInvalidField(event) {
    const group = event.target.closest("details");
    if (group) group.open = true;
  }

  const form = { record, values, change, update, options, busy };

  return (
    <form ref={formRef} className="sp-panel sp-form admin-editor" aria-labelledby={headingId}
      onInvalidCapture={revealInvalidField} onSubmit={submit}>
      <AdminPanelHeading id={headingId} title={`${record.id ? t("Edit", "تعديل") : t("Add", "إضافة")} ${noun}`} />
      {!options && !error && <AdminFeedback title={t("Loading form choices…", "جارٍ تحميل خيارات النموذج…")} loading />}
      <div className="admin-field-grid">
      {activeFields.map(({ name, label, type = "text", initial, choices, resource: lookup, required, maxLength, minLength, autoComplete, min, readOnly, render, onChange }) => {
        if (render) return <div className="admin-field-wide" key={name}>{render(form)}</div>;
        if (type === "hidden") return null;
        const value = values[name] ?? initial ?? "";
        const locked = busy || (typeof readOnly === "function" ? readOnly(form) : readOnly);
        function handleChange(next) {
          if (onChange) onChange(next, form);
          else change(name, next);
        }

        const props = {
          name, required, maxLength, minLength, autoComplete, value, disabled: locked,
          onChange: (event) => handleChange(event.target.value),
        };
        const errorId = `${headingId}-${name}-error`;
        const fieldError = fieldErrors[name]?.[0];
        const accessible = { "aria-invalid": fieldError ? true : undefined, "aria-describedby": fieldError ? errorId : undefined };
        const available = choices ?? options?.[name]?.map((item) => [item.id, item.name ?? item.title]);
        return (
          <label key={name} className={type === "checkbox" ? "sp-check" : undefined}>
            {type === "checkbox" ? <><input name={name} {...accessible} type="checkbox" checked={Boolean(value)} disabled={locked} onChange={(event) => handleChange(event.target.checked)} /> {label}</> : <>{label}
              {type === "textarea" ? <textarea {...props} {...accessible} />
                : choices || lookup ? <select {...props} {...accessible} disabled={locked || !options}><option value="">{t("Select", "اختر")} {label.toLowerCase()}</option>
                  {available && value !== "" && !available.some(([id]) => String(id) === String(value)) && <option value={value}>{t("Current selection", "الخيار الحالي")} (#{value})</option>}
                  {available?.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select> : <input {...props} {...accessible} type={type} min={min} />}
            </>}
            {fieldError && <span id={errorId} className="admin-field-error">{fieldError}</span>}
          </label>
        );
      })}
      </div>
      {extra?.(form)}
      {error && <div ref={errorSummary} tabIndex={-1}><Notice error>{error}</Notice></div>}
      <div className="sp-actions admin-form-actions">
        <button className="btn btn-primary" disabled={saveDisabled}>{busy ? t("Saving…", "جارٍ الحفظ…") : t(`Save ${noun}`, `حفظ ${noun}`)}</button>
        {!options && error && <button className="btn btn-outline" type="button" onClick={() => {
          setError("");
          setAttempt((value) => value + 1);
        }}>{t("Retry loading choices", "إعادة تحميل الخيارات")}</button>}
        <button className="btn btn-outline" type="button" disabled={busy} onClick={onCancel}>{t("Cancel", "إلغاء")}</button>
      </div>
    </form>
  );
}
