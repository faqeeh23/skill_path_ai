import { useLanguage } from "../../../hooks/useLanguage";
import { useState } from "react";
import { Link } from "react-router";
import { useResource } from "../../learning/hooks/useResource";
import { ResourceState } from "../../learning/components/FeatureUi";
import { Notice } from "../../../components/ui/SharedUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

function Reviewers({ pathId }) {
  const { t } = useLanguage();
  const current = useResource(`/api/admin/paths/${pathId}/instructors`);
  const [search, setSearch] = useState("");
  const users = useResource(
    `/api/admin/reviewer-options?search=${encodeURIComponent(search)}`,
  );
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const ids = selected ?? current.data?.instructors.map((u) => u.id) ?? [];
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await getCsrfCookie();
      await api.put(`/api/admin/paths/${pathId}/instructors`, {
        instructor_ids: ids,
      });
      current.refresh();
      setNotice({ message: t("Responsible instructors saved.", "تم حفظ المدرّسين المسؤولين.") });
    } catch (failure) {
      setNotice({
        error: true,
        message:
          failure.response?.data?.message ?? t("Unable to assign instructors.", "تعذّر تعيين المدرّسين."),
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save}>
      <h4>{t("Responsible instructors", "المدرّسون المسؤولون")}</h4>
      <p>
        {t("Only assigned instructors can view this path’s learner evidence and review ideas. A lesson assignment does not grant review access.", "يستطيع المدرّسون المعيّنون لهذا المسار فقط مراجعة الأفكار والاطلاع على تقدّم المتعلّمين. إسناد درس وحده لا يمنح صلاحية المراجعة.")}
      </p>
      <label>
        {t("Find active instructor", "البحث عن مدرّس نشط")}
        <input
          type="search"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <ResourceState resource={current}>
        <ResourceState resource={users}>
          <fieldset disabled={busy}>
            <legend>{t("Assign reviewers", "تعيين المراجعين")}</legend>

            <p>
              {t("Showing up to 50 matches; refine the name to find another instructor. Existing selections outside this search are preserved.", "تظهر أول 50 نتيجة. أدخل اسماً أدق للعثور على مدرّس آخر. لن تتغيّر اختياراتك السابقة عند البحث.")}
            </p>
            {users.data?.data?.map((u) => (
              <label className="sp-check" key={u.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(u.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...ids, u.id]
                        : ids.filter((id) => id !== u.id),
                    )
                  }
                />
                {u.name}
              </label>
            ))}
          </fieldset>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? t("Saving…", "جارٍ الحفظ…") : t("Save responsibility", "حفظ التعيين")}
          </button>
          <Notice error={notice?.error}>{notice?.message}</Notice>
        </ResourceState>
      </ResourceState>
    </form>
  );
}
export default function Readiness() {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const resource = useResource(`/api/admin/paths?page=${page}`);
  return (
    <>
      <header className="product-heading">
        <h2>{t("Curriculum readiness and responsibility", "جاهزية المنهج وتعيين المراجعين")}</h2>
        <p>
          {t("Published videos do not prove a curriculum is usable. Inspect coverage of each required leaf outcome before directing learners here.", "تحقّق من وجود دروس وتقييمات لكل مهارة مطلوبة في المنهج قبل توجيه المتعلّمين إلى المسار.")}
        </p>
      </header>
      <ResourceState resource={resource}>
        {resource.data?.data.map((path) => (
          <section className="learning-section" key={path.id}>
            <h3>{path.title}</h3>
            <p>
              {path.coverage.ready_lesson_outcomes} /{" "}
              {path.coverage.required_leaf_count} {t("outcomes with ready lessons ·", "من نواتج التعلّم لها دروس جاهزة ·")}{" "}
              {path.coverage.placement_ready
                ? t("Placement coverage ready", "اكتملت تغطية تحديد المستوى")
                : t("Placement coverage incomplete", "تغطية تحديد المستوى غير مكتملة")}
            </p>
            <p>
              {path.coverage.curriculum_ready
                ? t("Required lesson coverage ready", "الدروس المطلوبة متاحة")
                : t("Content unavailable or incomplete", "المحتوى غير متاح أو غير مكتمل")}
            </p>
            <details>
              <summary>{t("Missing content and assessment outcomes", "نواقص المحتوى ونواتج التعلّم في التقييم")}</summary>
              <div className="skill-table-wrap">
                <table className="skill-table">
                  <thead>
                    <tr>
                      <th>{t("Required outcome", "ناتج التعلّم المطلوب")}</th>
                      <th>{t("Ready lessons", "الدروس الجاهزة")}</th>
                      <th>{t("Placement coverage", "تغطية تحديد المستوى")}</th>
                      <th>{t("Action", "الإجراء")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {path.coverage.outcomes.map((skill) => (
                      <tr key={skill.id}>
                        <th scope="row">{skill.name}</th>
                        <td>{skill.ready_lessons}</td>
                        <td>{skill.has_assessment ? t("Covered", "مشمول") : t("Missing", "غير مشمول")}</td>
                        <td>
                          <Link to={`/admin/content?skill_id=${skill.id}`}>
                            {t("Review lessons", "مراجعة الدروس")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {path.coverage.parent_assignments.length > 0 && (
                <p>
                  {t("Legacy parent assignments need manual review:", "تحتاج المهارات الرئيسية المسندة سابقاً إلى مراجعة يدوية.")}{" "}
                  {path.coverage.parent_assignments
                    .map((s) => s.name)
                    .join(", ")}
                  {t(". No material has been remapped.", ". لم يتغيّر إسناد أي محتوى.")}
                </p>
              )}
            </details>
            <details>
              <summary>{t("Manage responsible reviewers", "إدارة المراجعين المعيّنين")}</summary>
              <Reviewers pathId={path.id} />
            </details>
          </section>
        ))}
        {resource.data?.last_page > 1 && (
          <div className="sp-actions">
            <button
              className="btn btn-outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              {t("Previous", "السابق")}
            </button>
            <span>
              {t("Page", "الصفحة")} {page} / {resource.data.last_page}
            </span>
            <button
              className="btn btn-outline"
              disabled={page >= resource.data.last_page}
              onClick={() => setPage(page + 1)}
            >
              {t("Next", "التالي")}
            </button>
          </div>
        )}
      </ResourceState>
    </>
  );
}
