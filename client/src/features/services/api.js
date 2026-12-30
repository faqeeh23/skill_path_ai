import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,

    withCredentials: true,

    withXSRFToken: true,

    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use((config) => {
    // Resolve on every request so switching languages keeps the current session.
    config.headers.set("Accept-Language", globalThis.document?.documentElement?.lang === "ar" ? "ar" : "en");
    return config;
});

export default api;
