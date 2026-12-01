import api from "./api";
import { getCsrfCookie } from "./authService";

export async function getCatalogPaths(params, signal) {
  return (await api.get("/api/catalog/paths", { params, signal })).data;
}

export async function getCatalogGoals(signal) {
  return (await api.get("/api/catalog/goals", { signal })).data;
}

export async function getCatalogPath(slug, signal) {
  return (await api.get(`/api/catalog/paths/${encodeURIComponent(slug)}`, { signal })).data;
}

export async function getStudentPaths(signal) {
  return (await api.get("/api/student/paths", { signal })).data;
}

export async function activateStudentPath(slug) {
  await getCsrfCookie();
  await api.put(`/api/student/paths/${encodeURIComponent(slug)}`);
}

export async function getStudentSkills(signal) {
  return (await api.get("/api/student/skills", { signal })).data;
}
