import { useEffect, useState } from "react";
import { faPenToSquare, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import AdminTable from "./AdminTable";
import RecordForm from "./RecordForm";
import { adminError, getAdmin } from "../services/adminService";

export default function RecordManager({ resource, title, noun, icon, description, columns, cells, filters, filterControls, fields, extra, toPayload, prepare, details, canEdit = () => true }) {
  const [editor, setEditor] = useState(null);
  const [record, setRecord] = useState(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!editor?.id) return;
    const controller = new AbortController();
    getAdmin(`${resource}/${editor.id}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setRecord(data); })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(adminError(failure, `Unable to load the ${noun}.`));
          setEditor(null);
        }
      });
    return () => controller.abort();
  }, [editor, noun, resource]);

  function open(id, mode) {
    setError("");
    setNotice("");
    setRecord(id ? null : {});
    setEditor({ id, mode });
  }

  return (
    <>
      <Header title={<><Icon icon={icon} /> {title}</>} action={fields && <button type="button" className="btn btn-primary"
        disabled={Boolean(editor)} onClick={() => open(null, "edit")}><Icon icon={faPlus} /> Add {noun}</button>}>{description}</Header>
      <Notice>{notice}</Notice>
      <Notice error>{error}</Notice>
      {editor && !record && <div className="sp-actions">
        <p role="status">Loading {noun} details…</p>
        <button type="button" className="btn btn-outline" onClick={() => setEditor(null)}>Cancel</button>
      </div>}
      {editor?.mode === "details" && record && <section className="sp-panel">
        <div className="sp-actions"><h2>{record.title ?? record.name ?? `Record #${record.id}`}</h2>
          <button type="button" onClick={() => setEditor(null)}>Close details</button></div>
        {details(record, () => {
          setEditor(null);
          setVersion((value) => value + 1);
        })}
      </section>}
      {editor?.mode === "edit" && record && <RecordForm resource={resource} noun={noun} fields={fields} extra={extra}
        record={prepare ? prepare(record) : record} toPayload={toPayload} onCancel={() => setEditor(null)}
        onSaved={() => {
          setEditor(null);
          setNotice(`Saved ${noun}.`);
          setVersion((value) => value + 1);
        }} />}
      <AdminTable resource={resource} title={title} version={version} filters={filters} filterControls={filterControls}
        columns={fields || details ? [...columns, "Actions"] : columns} renderRow={(row) => <tr key={row.id}>
          {cells(row)}
          {(fields || details) && <td><div className="sp-actions">
            {details && <button type="button" aria-label={`View ${row.title ?? row.name ?? `${noun} #${row.id}`}`}
              disabled={Boolean(editor)} onClick={() => open(row.id, "details")}>Details</button>}
            {fields && canEdit(row) && <button type="button" aria-label={`Edit ${row.title ?? row.name ?? `${noun} #${row.id}`}`}
              disabled={Boolean(editor)} onClick={() => open(row.id, "edit")}><Icon icon={faPenToSquare} /> Edit</button>}
          </div></td>}
        </tr>} />
    </>
  );
}
