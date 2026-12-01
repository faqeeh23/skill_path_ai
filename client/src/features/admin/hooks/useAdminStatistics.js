import { useEffect, useState } from "react";
import { adminError, getAdmin } from "../services/adminService";

export default function useAdminStatistics(days = 30) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getAdmin("statistics", { params: { days }, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ days, data }); })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ days, error: adminError(error, "Unable to load platform statistics.") });
      });
    return () => controller.abort();
  }, [attempt, days]);

  return { ...(state.days === days ? state : {}), retry: () => { setState({}); setAttempt((value) => value + 1); } };
}
