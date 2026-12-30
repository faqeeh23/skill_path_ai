import { useLanguage } from "../../../hooks/useLanguage";
import { Empty, Notice } from "../../../components/ui/SharedUi";
const states = {
  read: "مقروء", new: "جديد", draft: "مسوّدة", published: "منشور", archived: "مؤرشف", pending: "قيد الانتظار",
  processing: "قيد المعالجة", failed: "تعذّر الإكمال", ready: "جاهز", queued: "في قائمة الانتظار",
  approved: "مقبول", rejected: "مرفوض", active: "نشط", inactive: "غير نشط", completed: "مكتمل",
  in_progress: "قيد التقدّم", not_started: "لم يبدأ", submitted: "تم الإرسال", generating: "جارٍ الإنشاء",
};
export function StatusPill({ value, label }) {
  const { t } = useLanguage();
  return (
    <span className="learning-status" data-status={value}>
      {label ?? t(String(value ?? "Not started").replaceAll("_", " "), states[value ?? "not_started"])}
    </span>
  );
}
export function ResourceState({ resource, empty = false, children }) {
  const { t } = useLanguage();
  if (resource.loading)
    return (
      <div className="sp-panel learning-loading" role="status">
        {t("Loading your workspace…", "جارٍ تحميل مساحة العمل…")}
      </div>
    );
  if (resource.error)
    return (
      <section className="sp-panel">
        <Notice error>{resource.error}</Notice>
        <button className="btn btn-outline" onClick={resource.refresh}>
          {t("Try again", "حاول مجددًا")}
        </button>
      </section>
    );
  if (empty)
    return (
      <Empty title={t("Nothing here yet", "لا توجد عناصر بعد")}>
        {t("New records will appear here as you use the platform.", "ستظهر السجلات هنا عند استخدام المنصة.")}
      </Empty>
    );
  return children;
}
export function Pagination({ data, page, setPage }) {
  const { t } = useLanguage();
  if (!data?.last_page || data.last_page < 2) return null;
  return (
    <nav className="learning-pagination" aria-label={t("Results pages", "صفحات النتائج")}>
      <button
        className="btn btn-outline"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        {t("Previous", "السابق")}
      </button>
      <span>
        {t("Page","صفحة")} {page} {t("of","من")} {data.last_page}
      </span>
      <button
        className="btn btn-outline"
        disabled={page >= data.last_page}
        onClick={() => setPage(page + 1)}
      >
        {t("Next", "التالي")}
      </button>
    </nav>
  );
}
