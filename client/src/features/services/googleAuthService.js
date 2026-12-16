const API_URL = import.meta.env.VITE_API_URL
import { withPathIntent } from "../auth/pathIntent";

export function loginWithGoogle(intent) {
    if (!API_URL) {
        throw new Error("Google authentication is not configured yet.")
    }

    const backendUrl = API_URL.replace(/\/+$/, "");
    window.location.assign(withPathIntent(`${backendUrl}/auth/google`, intent));
}
