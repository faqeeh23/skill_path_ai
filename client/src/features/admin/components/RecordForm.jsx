import { Fragment, useEffect, useState } from "react";
import { Notice } from "../../../components/ui/SharedUi";
import { adminError, getAdminOptions, saveAdmin } from "../services/adminService";

export default function RecordForm({ resource, noun, record, fields, extra, toPayload, onCancel, onSaved }) {
  const [values, setValues] = useState(record);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isEditing = Boolean(record.id);

  useEffect(() => {
    const controller = new AbortController();
    const lookups = fields.filter(({ resource: lookup, createOnly }) => lookup && !(isEditing && createOnly));
    Promise.all(lookups.map(async ({ name, resource: lookup, filters }) => [
      name,
      await getAdminOptions(lookup, controller.signal, filters),
    ]))
      .then((data) => { if (!controller.signal.aborted) setOptions(Object.fromEntries(data)); })
      .catch((failure) => { if (!controller.signal.aborted) setError(adminError(failure, "Unable to load form choices.")); });
    return () => controller.abort();
  }, [fields, attempt, isEditing]);

  function update(patch) {
    setValues((previous) => ({ ...previous, ...patch }));
  }

  function change(name, value) {
    update({ [name]: value });
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !options) return;
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(fields
        .filter(({ type, createOnly }) => type !== "hidden" && !(isEditing && createOnly))
        .map(({ name, type, initial }) => [
          name,
          type === "checkbox" ? Boolean(values[name] ?? initial) : (values[name] ?? initial ?? ""),
        ]));
      await saveAdmin(resource, record.id, toPayload ? toPayload(data, values) : data);
      onSaved();
    } catch (failure) {
      setError(adminError(failure, `Unable to save the ${noun}.`));
    } finally {
      setBusy(false);
    }
  }

  const form = { record, values, change, update, options, busy };

  return (
    <form className="sp-panel sp-form" onSubmit={submit}>
      <h2>{record.id ? "Edit" : "Add"} {noun}</h2>
      {!options && <p role="status">{error ? "Form choices unavailable." : "Loading form choices…"}</p>}
      {fields.map(({ name, label, type = "text", initial, choices, resource: lookup, required, maxLength, min, readOnly, render, onChange, createOnly }) => {
        if (isEditing && createOnly) return null;
        if (render) return <Fragment key={name}>{render(form)}</Fragment>;
        if (type === "hidden") return null;
        const value = values[name] ?? initial ?? "";
        const locked = busy || (typeof readOnly === "function" ? readOnly(form) : readOnly);
        function handleChange(next) {
          if (onChange) onChange(next, form);
          else change(name, next);
        }

        const props = {
          name, required, maxLength, value, disabled: locked,
          onChange: (event) => handleChange(event.target.value),
        };
        const available = choices ?? options?.[name]?.map((item) => [item.id, item.name ?? item.title]);
        return (
          <label key={name} className={type === "checkbox" ? "sp-check" : undefined}>
            {type === "checkbox" ? <><input name={name} type="checkbox" checked={Boolean(value)} disabled={locked} onChange={(event) => handleChange(event.target.checked)} /> {label}</> : <>{label}
              {type === "textarea" ? <textarea {...props} />
                : choices || lookup ? <select {...props} disabled={locked || !options}><option value="">Select {label.toLowerCase()}</option>
                  {available && value !== "" && !available.some(([id]) => String(id) === String(value)) && <option value={value}>Current selection (#{value})</option>}
                  {available?.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select> : <input {...props} type={type} min={min} />}
            </>}
          </label>
        );
      })}
      {extra?.(form)}
      <Notice error>{error}</Notice>
      <div className="sp-actions">
        <button className="btn btn-primary" disabled={!options || busy}>{busy ? "Saving…" : `Save ${noun}`}</button>
        {!options && error && <button className="btn btn-outline" type="button" onClick={() => {
          setError("");
          setAttempt((value) => value + 1);
        }}>Retry loading choices</button>}
        <button className="btn btn-outline" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
