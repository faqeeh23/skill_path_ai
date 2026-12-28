const API_URL = import.meta.env.VITE_API_URL
import { withPathIntent } from "../auth/pathIntent";

export function loginWithGoogle(intent, returnTo) {
    if (!API_URL) {
        throw new Error("Google authentication is not configured yet.")
    }

    const backendUrl = API_URL.replace(/\/+$/, "");
    const url = new URL(withPathIntent(`${backendUrl}/auth/google`, intent));
    if (!intent && returnTo && returnTo !== "/dashboard") url.searchParams.set("return_to", returnTo);
    window.location.assign(url.href);
}
