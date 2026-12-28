import api from "./api";
import { getCsrfCookie } from "./authService";

export async function getCatalogPaths(params, signal) {
  return (await api.get("/api/catalog/paths", { params, signal })).data;
}

export async function getCatalogGoals(signal) {
  return (await api.get("/api/catalog/goals", { signal })).data;
}

export async function getCatalogPath(slug, signal, params) {
  return (await api.get(`/api/catalog/paths/${encodeURIComponent(slug)}`, { signal, params })).data;
}

export async function getStudentPaths(signal) {
  return (await api.get("/api/student/paths", { signal })).data;
}

export async function activateStudentPath(slug) {
  await getCsrfCookie();
  await api.put(`/api/student/paths/${encodeURIComponent(slug)}`);
}

export function pathActivationError(failure) {
  switch (failure.response?.data?.reason) {
    case "path_already_selected":
      return { message: "You already chose a learning path. You cannot switch to another path.", selected: true };
    case "trial_available":
      return { message: "Activate your free trial to continue with this path.", requiresAccess: true };
    case "subscription_required":
      return { message: "Review your learning access to continue with this path.", requiresAccess: true };
    default:
      return {
        message: failure.response?.status === 404
          ? "This path is no longer available."
          : "Unable to activate this path. Try again.",
        requiresAccess: false,
      };
  }
}

export async function getStudentSkills(signal) {
  return (await api.get("/api/student/skills", { signal })).data;
}
