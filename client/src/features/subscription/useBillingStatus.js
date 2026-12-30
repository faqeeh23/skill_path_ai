import { useLanguage } from "../../hooks/useLanguage";
import { useEffect, useState } from "react";
import api from "../services/api";
import { getCsrfCookie } from "../services/authService";
import { isCheckoutPaid } from "./billingApi";
export default function useBillingStatus(session, waiting) {
  const { t } = useLanguage();
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  const url = `/api/billing/subscription${session ? `?session_id=${encodeURIComponent(session)}` : ""}`;
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let attempts = 0;
    let recoveryAttempted = false;
    async function load() {
      try {
        const { data } = await api.get(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const pending =
          waiting && data.checkout?.status !== "expired" && (!isCheckoutPaid(data.checkout) || data.plan !== "pro");
        setResponse({ url, data, timedOut: pending && ++attempts >= 20 });
        if (pending && isCheckoutPaid(data.checkout) && !recoveryAttempted) {
          recoveryAttempted = true;
          try {
            await getCsrfCookie(controller.signal);
            if (controller.signal.aborted) return;
            await api.post("/api/billing/reconcile", { session_id: session }, { signal: controller.signal });
          } catch {
            // Keep the confirmed receipt visible while waiting for a webhook or manual refresh.
          }
        }
        if (controller.signal.aborted) return;
        if (pending && attempts < 20) timer = setTimeout(load, 2500);
      } catch {
        if (!controller.signal.aborted)
          setResponse((previous) => ({
            url,
            data: previous?.url === url ? previous.data : undefined,
            error: true,
          }));
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, revision, waiting, session]);
  const current = response?.url === url ? response : null;
  return {
    data: current?.data,
    error: current?.error && t(
      "Unable to retrieve billing. Retry without making another payment.",
      "تعذّر تحميل بيانات الفوترة. أعد المحاولة دون إجراء دفعة جديدة.",
    ),
    timedOut: current?.timedOut,
    loading: !current,
    refresh: () => setRevision((v) => v + 1),
  };
}
