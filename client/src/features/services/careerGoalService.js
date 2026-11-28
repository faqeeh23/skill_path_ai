import api from "./api";
import { getCsrfCookie } from "./authService";

export async function listCareerGoals(signal) {
    const response = await api.get("/api/admin/career-goals", { signal });
    return response.data;
}

export async function createCareerGoal(data) {
    return saveCareerGoal("/api/admin/career-goals", data);
}

export async function updateCareerGoal(id, data) {
    return saveCareerGoal(`/api/admin/career-goals/${id}`, data, "PUT");
}

async function saveCareerGoal(url, data, method) {
    const formData = new FormData();

    if (method) {
        formData.append("_method", method);
    }

    formData.append("name", data.name);
    formData.append("description", data.description ?? "");
    const selection = data.iconSelection;
    formData.append("icon_mode", selection?.mode ?? "keep");

    if (selection?.mode === "library") {
        for (const icon of selection.icons ?? []) {
            formData.append("icon_keys[]", icon.key);
        }
    }
    if (selection?.mode === "upload" && selection.file) {
        formData.append("icon", selection.file);
    }

    await getCsrfCookie();
    const response = await api.post(
        url,
        formData,
        {
            headers: {
                // Suppress the shared JSON header so the browser sets the multipart boundary.
                "Content-Type": false,
            },
        }
    );

    return response.data;
}
