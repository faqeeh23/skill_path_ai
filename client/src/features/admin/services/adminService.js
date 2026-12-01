import api from "../../services/api";
import { getCsrfCookie } from "../../services/authService";

const base = "/api/admin";

export async function getAdmin(resource, { params, signal } = {}) {
  const response = await api.get(`${base}/${resource}`, { params, signal });
  return response.data;
}

export async function getAdminOptions(resource, signal, filters = {}) {
  const first = await getAdmin(resource, { params: filters, signal });
  if (Array.isArray(first)) return first;
  const records = [...first.data];
  for (let page = 2; page <= first.last_page; page += 1) {
    const next = await getAdmin(resource, { params: { ...filters, page }, signal });
    records.push(...next.data);
  }
  return records;
}

export async function saveAdmin(resource, id, payload) {
  await getCsrfCookie();
  const url = `${base}/${resource}${id ? `/${id}` : ""}`;
  if (payload instanceof FormData) {
    if (id) payload.set("_method", "PUT");
    return (await api.post(url, payload, { headers: { "Content-Type": false } })).data;
  }
  return (await (id ? api.put(url, payload) : api.post(url, payload))).data;
}

export async function deleteAdmin(resource, id) {
  await getCsrfCookie();
  await api.delete(`${base}/${resource}/${id}`);
}

export function adminError(error, fallback) {
  const response = error.response;
  if (response?.status === 401) return "Your session has expired. Sign in and try again.";
  if (response?.status === 403) return "Your account does not have permission for this action.";
  if (!response || response.status >= 500) return fallback;
  return Object.values(response.data?.errors ?? {})[0]?.[0] ?? response.data?.message ?? fallback;
}
