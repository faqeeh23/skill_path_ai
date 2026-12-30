import api from "../features/services/api";
import { useState, useEffect, useRef } from "react";
import { AuthContext } from "./AuthContext";
import * as authService from "../features/services/authService";
export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const initialSession = useRef(null);

    // Check authentication when the application starts
    useEffect(() => {
        let ignore = false;

        initialSession.current ??= authService.getSession();

        initialSession.current
            .then((data) => {
                if (!ignore) {
                    setUser(data);
                }
            })
            .catch((err) => {
                if (!ignore) {
                    setUser(null);

                    setError(err);
                }
            })
            .finally(() => {
                if (!ignore) {
                    setLoading(false);
                }
            });

        return () => {
            ignore = true;
        };
    }, []);

    // An expired protected request may arrive while another tab renews the session.
    // Recheck the cookie before clearing identity. Never replay a write.
    useEffect(() => {
        if (!user) return;
        let current = true;
        let pending;
        function recheck() {
            pending ??= authService.getSession()
                .then((session) => {
                    if (!current) return;
                    if (session && session.id !== user.id) {
                        // Clear the previous account's mounted resources before switching.
                        window.location.reload();
                        return;
                    }
                    setUser(session);
                    setError(null);
                })
                .catch(() => {
                    // A network failure is not evidence of logout.
                })
                .finally(() => { pending = null; });
        }
        const interceptor = api.interceptors.response.use(undefined, (failure) => {
            if ([401, 419].includes(failure.response?.status) && failure.config?.url !== "/api/session") recheck();
            return Promise.reject(failure);
        });
        window.addEventListener("focus", recheck);
        return () => {
            current = false;
            api.interceptors.response.eject(interceptor);
            window.removeEventListener("focus", recheck);
        };
    }, [user]);

    // Refresh authenticated user
    async function refreshUser() {
        try {
            setError(null);

            const data = await authService.getUser();

            setUser(data);

            return data;

        } catch (err) {
            if (err.response?.status === 401) {
                setUser(null);
                return null;
            }

            setError(err);
            throw err;
        }
    }

    // Login
    async function login(payload) {
        await authService.login(payload);

        return await refreshUser();
    }

    // Register
    async function register(payload) {
        await authService.register(payload);

        return await refreshUser();
    }

    // Logout
    async function logout() {
        await authService.logout();

        setUser(null);
        setError(null);
    }

    return (
    <AuthContext.Provider
        value={{
            user,
            loading,
            error,
            isAuthenticated: !!user,
            login,
            register,
            logout,
            refreshUser
        }}
    >
        {children}
    </AuthContext.Provider>
);
}
