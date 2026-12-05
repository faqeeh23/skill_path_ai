import { useEffect, useState } from "react";
import api from "../services/api";
import { isCheckoutPaid } from "./billingApi";
export default function useBillingStatus(session, waiting) {
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  const url = `/api/billing/subscription${session ? `?session_id=${encodeURIComponent(session)}` : ""}`;
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let attempts = 0;
    async function load() {
      try {
        const { data } = await api.get(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const pending =
          waiting && data.checkout?.status !== "expired" && (!isCheckoutPaid(data.checkout) || data.plan !== "pro");
        setResponse({ url, data, timedOut: pending && ++attempts >= 20 });
        if (pending && attempts < 20) timer = setTimeout(load, 2500);
      } catch (failure) {
        if (!controller.signal.aborted)
          setResponse((previous) => ({
            url,
            data: previous?.url === url ? previous.data : undefined,
            error:
              failure.response?.data?.message ??
              "Unable to retrieve billing. Retry without making another payment.",
          }));
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, revision, waiting]);
  const current = response?.url === url ? response : null;
  return {
    data: current?.data,
    error: current?.error,
    timedOut: current?.timedOut,
    loading: !current,
    refresh: () => setRevision((v) => v + 1),
  };
}
