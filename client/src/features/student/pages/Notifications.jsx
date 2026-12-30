import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Header, Notice } from "../../../components/ui/SharedUi";
import { useResource } from "../../learning/hooks/useResource";
import { Pagination, ResourceState, StatusPill } from "../../learning/components/FeatureUi";
import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

export default function Notifications({ instructor = false }) {
  const { t, language } = useLanguage();
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const resource = useResource(`/api/notifications?page=${page}&unread=${Number(unread)}`, 30000);
  const { pathname } = useLocation();
  const allowedPrefix = instructor ? "/instructor/" : pathname.startsWith("/admin") ? "/admin/" : "/dashboard/";
  const rows = resource.data?.data ?? [];
  const count = resource.data?.unread_count ?? 0;

  async function read() {
    setBusy(true);
    setNotice(null);
    try {
      await getCsrfCookie();
      await api.put("/api/notifications/read");
      setPage(1);
      resource.refresh();
      setNotice({ message: t("All notifications marked as read.", "حُدّدت جميع الإشعارات كمقروءة.") });
    } catch {
      setNotice({ error: true, message: t("Unable to mark notifications as read.", "تعذّر تحديد الإشعارات كمقروءة.") });
    } finally {
      setBusy(false);
    }
  }

  function filter(value) {
    setUnread(value);
    setPage(1);
  }

  return (
    <>
      <Header title={t("Notifications", "الإشعارات")} action={
        <button type="button" className="btn btn-outline" disabled={busy || count === 0} onClick={read}>
          {busy ? t("Updating…", "جارٍ التحديث…") : instructor ? t("Mark all as read", "تحديد الكل كمقروء") : t("Mark all read", "تحديد الكل كمقروء")}
        </button>
      }>
        {instructor ? t("Follow updates on videos and assessment drafts.", "تابع مستجدات الفيديوهات ومسودات الاختبارات.") : t("Updates about your learning and content.", "مستجدات تعلّمك والمحتوى.")}
      </Header>
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      {instructor ? <div className="sp-actions instructor-notification-filters" aria-label={t("Filter notifications", "تصفية الإشعارات")} role="group">
        <button type="button" className={unread ? "btn btn-outline" : "btn btn-primary"} aria-pressed={!unread} onClick={() => filter(false)}>{t("All updates", "كل المستجدات")}</button>
        <button type="button" className={unread ? "btn btn-primary" : "btn btn-outline"} aria-pressed={unread} onClick={() => filter(true)}>{t("Unread", "غير مقروء")}{count > 0 ? ` (${count})` : ""}</button>
      </div> : <label className="sp-check"><input type="checkbox" checked={unread} onChange={(event) => filter(event.target.checked)} /> {t("Unread only", "غير المقروءة فقط")}</label>}
      <ResourceState resource={resource}>
        <section className={instructor ? "instructor-list" : "sp-panel"} aria-label={t("Updates", "المستجدات")}>
          {rows.map((notification) => (
            <article className={instructor ? "instructor-row instructor-notification" : "sp-list-row"} key={notification.id} data-unread={!notification.read_at}>
              <div>
                <h2>{notification.data.title ?? t("Learning update", "مستجدات التعلّم")}{instructor && !notification.read_at && <span className="instructor-unread-label">{t("Unread", "غير مقروء")}</span>}</h2>
                <p>{notification.data.message}</p>
                <time dateTime={notification.created_at}>
                  {new Date(notification.created_at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </div>
              {notification.data.action_url?.startsWith(allowedPrefix) &&
                <Link className="btn btn-outline" to={notification.data.action_url}>{t("Open update", "فتح التحديث")}</Link>}
              {!instructor && <StatusPill value={notification.read_at ? "read" : "new"} />}
            </article>
          ))}
          {rows.length === 0 && <div className="instructor-empty"><h3>{unread ? t("You’re caught up", "اطّلعت على جميع الإشعارات") : t("No notifications yet", "لا توجد إشعارات بعد")}</h3>
            <p>{unread ? t("You have no unread updates.", "لا توجد إشعارات غير مقروءة.") : t("New updates will appear here.", "ستظهر المستجدات هنا.")}</p>
          </div>}
        </section>
        <Pagination data={resource.data} page={page} setPage={setPage} />
      </ResourceState>
    </>
  );
}
