import { useEffect, useState } from "react";
import { Notice } from "../../../components/ui/SharedUi";
import { adminError, getAdminOptions, saveAdmin } from "../services/adminService";

export default function RecordForm({ resource, noun, record, fields, extra, toPayload, onCancel, onSaved }) {
  const [values, setValues] = useState(record);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all(fields.filter((field) => field.resource).map(async (field) => [field.name,
      await getAdminOptions(field.resource, controller.signal, field.filters)]))
      .then((data) => { if (!controller.signal.aborted) setOptions(Object.fromEntries(data)); })
      .catch((failure) => { if (!controller.signal.aborted) setError(adminError(failure, "Unable to load form choices.")); });
    return () => controller.abort();
  }, [fields, attempt]);

  function change(name, value) {
    setValues((previous) => ({ ...previous, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(fields.filter(({ type }) => type !== "hidden").map(({ name, type, initial }) => [name,
        type === "checkbox" ? Boolean(values[name] ?? initial) : (values[name] ?? initial ?? "")]));
      await saveAdmin(resource, record.id, toPayload ? toPayload(data, values) : data);
      onSaved();
    } catch (failure) {
      setError(adminError(failure, `Unable to save the ${noun}.`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="sp-panel sp-form" onSubmit={submit}>
      <h2>{record.id ? "Edit" : "Add"} {noun}</h2>
      {!options && <p role="status">{error ? "Form choices unavailable." : "Loading form choices…"}</p>}
      {fields.map(({ name, label, type = "text", initial, choices, resource: lookup, required, maxLength, min, readOnly }) => {
        if (type === "hidden") return null;
        const value = values[name] ?? initial ?? "";
        const props = { name, required, maxLength, value, disabled: busy || readOnly, onChange: (event) => change(name, event.target.value) };
        const available = choices ?? options?.[name]?.map((item) => [item.id, item.name ?? item.title]);
        return (
          <label key={name} className={type === "checkbox" ? "sp-check" : undefined}>
            {type === "checkbox" ? <><input name={name} type="checkbox" checked={Boolean(value)} disabled={busy || readOnly} onChange={(event) => change(name, event.target.checked)} /> {label}</> : <>{label}
              {type === "textarea" ? <textarea {...props} />
                : choices || lookup ? <select {...props} disabled={busy || readOnly || !options}><option value="">Select {label.toLowerCase()}</option>
                  {available && value !== "" && !available.some(([id]) => String(id) === String(value)) && <option value={value}>Current selection (#{value})</option>}
                  {available?.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select> : <input {...props} type={type} min={min} />}
            </>}
          </label>
        );
      })}
      {extra?.({ values, change, busy, options })}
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
