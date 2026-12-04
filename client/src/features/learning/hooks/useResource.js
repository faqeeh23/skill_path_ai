import { useEffect, useState } from "react";
import api from "../../services/api";

export function useResource(url, poll = 0) {
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    api
      .get(url, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResponse({ url, revision, data });
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setResponse({
            url,
            revision,
            error:
              failure.response?.data?.message ??
              "Unable to load this page. Check your connection and retry.",
          });
      });
    return () => controller.abort();
  }, [url, revision]);
  useEffect(() => {
    if (!url || !poll) return;
    const timer = setInterval(() => setRevision((v) => v + 1), poll);
    return () => clearInterval(timer);
  }, [url, poll]);
  const current = response?.url === url ? response : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: !current,
    refresh: () => setRevision((v) => v + 1),
  };
}
