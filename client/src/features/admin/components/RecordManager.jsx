import { useLanguage } from "../../../hooks/useLanguage";
import { useEffect, useEffectEvent, useState } from "react";
import { useSearchParams } from "react-router";
import { faPenToSquare, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Header, Icon, Notice } from "../../../components/ui/SharedUi";
import AdminTable from "./AdminTable";
import { AdminFeedback } from "./AdminData";
import AdminPanelHeading from "./AdminPanelHeading";
import useAdminPanelFocus from "../hooks/useAdminPanelFocus";
import RecordForm from "./RecordForm";
import { adminError, getAdmin } from "../services/adminService";

export default function RecordManager({ resource, title, noun, icon, description, columns, cells, filters, filterControls, fields, extra, toPayload, prepare, details, detailsLabel = "Details", createDefaults, headingAs, canSubmit, canEdit = () => true, revision, onChanged }) {
  const { t } = useLanguage();
  const detailsAction = detailsLabel === "Details" ? t("Details", "التفاصيل") : detailsLabel;
  const [params, setParams] = useSearchParams();
  const addRequested = fields && params.get("add") === "1" && !params.has("edit");
  const [editor, setEditor] = useState(() => {
    if (addRequested) return { id: null, mode: "edit" };
    const id = params.get("edit");
    return /^\d+$/.test(id) ? { id: Number(id), mode: details ? "details" : "edit" } : null;
  });
  const [record, setRecord] = useState(() => addRequested ? createDefaults ?? {} : null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { remember, restore } = useAdminPanelFocus();

  const reportLoadError = useEffectEvent((failure) => {
    setError(adminError(failure, t(`Unable to load the ${noun}.`, `تعذّر تحميل ${noun}.`)));
  });

  useEffect(() => {
    if (!editor?.id) return;
    const controller = new AbortController();
    getAdmin(`${resource}/${editor.id}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setRecord(data); })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          reportLoadError(failure);
          setEditor(null);
        }
      });
    return () => controller.abort();
  }, [editor, resource]);

  function open(element, id, mode) {
    remember(element);
    setError("");
    setNotice("");
    setRecord(id ? null : (createDefaults ?? {}));
    setEditor({ id, mode });
  }

  function closeEditor() {
    setEditor(null);
    if (addRequested) {
      const next = new URLSearchParams(params);
      next.delete("add");
      setParams(next, { replace: true });
    }
    restore();
  }

  return (
    <>
      <Header as={headingAs} title={<><Icon icon={icon} /> {title}</>} action={fields && <button type="button" className="btn btn-primary"
        disabled={Boolean(editor)} onClick={(event) => open(event.currentTarget, null, "edit")}><Icon icon={faPlus} /> {t("Add", "إضافة")} {noun}</button>}>{description}</Header>
      <Notice>{notice}</Notice>
      <Notice error>{error}</Notice>
      {editor && !record && <AdminFeedback title={t(`Loading ${noun} details…`, `جارٍ تحميل تفاصيل ${noun}…`)} loading
        action={<button type="button" className="btn btn-outline" onClick={closeEditor}>{t("Cancel", "إلغاء")}</button>} />}
      {editor?.mode === "details" && record && <section className="sp-panel admin-editor" aria-labelledby="admin-record-details">
        <AdminPanelHeading id="admin-record-details" title={record.title ?? record.name ?? t(`Record #${record.id}`, `السجل رقم ${record.id}`)} onClose={closeEditor} />
        {details(record, ({ keepOpen = false, message } = {}) => {
          if (!keepOpen) closeEditor();
          if (message) setNotice(message);
          setVersion((value) => value + 1);
          onChanged?.();
        }, fields && canEdit(record) ? () => setEditor((current) => ({ ...current, mode: "edit" })) : undefined)}
      </section>}
      {editor?.mode === "edit" && record && <RecordForm resource={resource} noun={noun} fields={fields} extra={extra}
        record={prepare ? prepare(record) : record} toPayload={toPayload} canSubmit={canSubmit} onCancel={closeEditor}
        onSaved={() => {
          closeEditor();
          setNotice(t(`Saved ${noun}.`, `تم حفظ ${noun}.`));
          setVersion((value) => value + 1);
          onChanged?.();
        }} />}
      <AdminTable resource={resource} title={title} version={`${version}:${revision ?? ""}`} filters={filters} filterControls={filterControls}
        columns={fields || details ? [...columns, t("Actions", "الإجراءات")] : columns} renderRow={(row) => <tr key={row.id}>
          {cells(row)}
          {(fields || details) && <td><div className="sp-actions">
            {details && <button type="button" aria-label={`${detailsAction} ${row.title ?? row.name ?? `${noun} #${row.id}`}`}
              disabled={Boolean(editor)} onClick={(event) => open(event.currentTarget, row.id, "details")}>{detailsAction}</button>}
            {fields && canEdit(row) && <button type="button" aria-label={`${t("Edit", "تعديل")} ${row.title ?? row.name ?? `${noun} #${row.id}`}`}
              disabled={Boolean(editor)} onClick={(event) => open(event.currentTarget, row.id, "edit")}><Icon icon={faPenToSquare} /> {t("Edit", "تعديل")}</button>}
          </div></td>}
        </tr>} />
    </>
  );
}
