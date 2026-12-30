import { useEffect, useState } from "react";
import { useLanguage } from "../../../hooks/useLanguage";
import api from "../../services/api";

export function useResource(url, poll = 0, refreshKey) {
  const { t } = useLanguage();
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!url) return;
    let timer;
    const controller = new AbortController();
    api
      .get(url, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResponse({ url, revision, data });
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          const status = failure.response?.status;
          setResponse({
            url,
            revision,
            failed: true,
            message: status < 500 ? failure.response?.data?.message : null,
          });
        }
      })
      .finally(() => {
        if (poll && !controller.signal.aborted) {
          timer = setTimeout(() => setRevision((v) => v + 1), poll);
        }
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, revision, poll, refreshKey]);
  const current = response?.url === url ? response : null;
  return {
    data: current?.data,
    error: current?.failed
      ? current.message ?? t("Unable to load this page. Check your connection and retry.", "تعذّر تحميل الصفحة. تحقّق من اتصالك وأعد المحاولة.")
      : undefined,
    loading: !current,
    refresh: () => setRevision((v) => v + 1),
  };
}
