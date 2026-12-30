import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCompass,
  faRoute,
  faBoxOpen,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import { getCatalogGoals, getCatalogPaths } from "../../features/services/catalogService";
import PathSelector from "./PathSelector";
import PathFilters from "../../pages/explore/PathFilters";
import "../../styles/explorePaths.css";

export default function ExplorePaths({ basePath = "/paths", firstPath = false }) {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const category = params.get("category") || "All";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  const [goals, setGoals] = useState([]);
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const selectedGoal = goals.find((goal) => goal.name === category)?.id;
  const requestKey = JSON.stringify([search, selectedGoal, page, attempt]);
  const current = result?.key === requestKey ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    getCatalogGoals(controller.signal)
      .then((records) => { if (!controller.signal.aborted) setGoals(records); })
      .catch(() => {});
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getCatalogPaths({ search: search.trim().slice(0, 160) || undefined, career_goal_id: selectedGoal, page }, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return;
          if (page > data.last_page) {
            setParams((previous) => {
              const next = new URLSearchParams(previous);
              if (data.last_page === 1) next.delete("page");
              else next.set("page", String(data.last_page));
              return next;
            }, { replace: true });
            return;
          }
          setResult({ key: requestKey, data });
        })
        .catch(() => { if (!controller.signal.aborted) setResult({ key: requestKey, error: true }); });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, selectedGoal, page, requestKey, setParams]);

  function updateFilter(name, value, fallback) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (name !== "page") next.delete("page");
        if (value === fallback) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true },
    );
  }

  const total = current?.data?.total;
  const paths = current?.data?.data ?? [];

  function resetFilters() {
    setParams({});
  }

  return (
    <div className="explore-page paths-catalog">
      <section className="container explore-heading">
        <span className="eyebrow">
          <FontAwesomeIcon icon={faCompass} className="eyebrow-icon" />
          {t("Discover your next skill", "اكتشف مهارتك التالية")}
        </span>
        <h1>{firstPath ? t("Choose your career path", "اختر مسارك المهني") : t("Explore learning paths", "استكشف المسارات التعليمية")}</h1>
        <p>
          {firstPath
            ? t("Compare the skills in each path. Your choice is final. After you confirm, your dashboard will show any placement quiz you need before lessons begin.", "قارن المهارات في كل مسار. اختيارك نهائي، وبعد التأكيد ستظهر في لوحتك اختبارات تحديد المستوى المطلوبة.")
            : t("Find a learning journey that aligns with your goals, interests, and future.", "ابحث عن رحلة تعليمية تناسب أهدافك واهتماماتك وطموحك.")}
        </p>
      </section>

      <section
        className="container explore-content"
        aria-label={t("Explore learning paths", "استكشف المسارات التعليمية")}
      >
        <PathFilters
          search={search}
          onSearchChange={(value) => updateFilter("q", value, "")}
          category={category}
          categories={[{ id: "all", name: "All" }, ...goals]}
          onCategoryChange={(value) => updateFilter("category", value, "All")}
        >
          <div className="explore-results-header">
            <h2>
              <FontAwesomeIcon icon={faRoute} className="results-header-icon" />
              <span>{t("Available paths", "المسارات المتاحة")}</span>
            </h2>
            {total !== undefined && <span role="status">{t(`${total} ${total === 1 ? "path" : "paths"} found`, `عدد المسارات ${total}`)}</span>}
          </div>

          {!current ? <p role="status">{t("Loading learning paths…", "جارٍ تحميل المسارات…")}</p>
            : current.error ? <div className="explore-empty"><p role="alert">{t("Unable to load the learning catalog.", "تعذّر تحميل المسارات.")}</p>
              <button className="btn btn-outline" onClick={() => setAttempt(attempt + 1)}>{t("Try again", "حاول مجددًا")}</button></div>
            : paths.length > 0 ? (
            <PathSelector paths={paths} basePath={basePath} />
          ) : (
            <div className="explore-empty">
              <FontAwesomeIcon icon={faBoxOpen} className="empty-icon" />
              <h3>{t("No paths found", "لا توجد مسارات مطابقة")}</h3>
              <p>{t("Try changing your search or filters.", "غيّر عبارة البحث أو خيارات التصفية.")}</p>
              <button
                className="btn btn-primary"
                type="button"
                onClick={resetFilters}
              >
                <FontAwesomeIcon icon={faRotateLeft} className="btn-icon" />
                <span>{t("Reset filters", "إعادة ضبط التصفية")}</span>
              </button>
            </div>
          )}
          {current?.data?.last_page > 1 && <nav className="sp-actions" aria-label="Learning catalog pages">
            <button className="btn btn-outline" disabled={page === 1} onClick={() => updateFilter("page", String(page - 1), "1")}>{t("Previous", "السابق")}</button>
            <span>Page {page} of {current.data.last_page}</span>
            <button className="btn btn-outline" disabled={page >= current.data.last_page} onClick={() => updateFilter("page", String(page + 1), "1")}>{t("Next", "التالي")}</button>
          </nav>}
        </PathFilters>
      </section>
    </div>
  );
}
