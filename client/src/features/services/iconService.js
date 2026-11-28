import api from "./api";

export async function getIcons(signal) {
  const response = await api.get("/api/admin/icons", { signal });
  return response.data;
}
