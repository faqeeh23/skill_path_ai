import { BillingContext } from "../features/subscription/BillingContext";
import { matchPath, Navigate, useLocation } from "react-router";
import { pathIntent, withPathIntent } from "../features/auth/pathIntent";
import { ResourceState } from "../features/learning/components/FeatureUi";
import { useResource } from "../features/learning/hooks/useResource";

export default function StudentSetupGate({ children, selectingPath = false }) {
  const location = useLocation();
  const billing = useResource("/api/billing/subscription", 0, location.pathname);
  const intent = pathIntent(location.search);

  if (!billing.error && billing.data?.requires_plan_selection) {
    const destination = location.pathname + location.search + location.hash;

    return <Navigate to={withPathIntent("/choose-plan", intent)} state={{ destination }} replace />;
  }

  if (billing.data && !billing.error) {
    if (billing.data.requires_path_selection && !selectingPath) {
      const viewedPath = matchPath("/dashboard/explore/:pathId", location.pathname)?.params.pathId;
      const slug = intent?.path ?? viewedPath;
      return <Navigate to={slug ? `/choose-path/${encodeURIComponent(slug)}` : "/choose-path"} replace />;
    }

    if (selectingPath && !billing.data.requires_path_selection) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <ResourceState resource={billing}>{billing.data && <BillingContext.Provider value={billing.data}>{children}</BillingContext.Provider>}</ResourceState>;
}
