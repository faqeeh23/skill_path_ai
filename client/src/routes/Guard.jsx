import { Navigate, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import LoadingScreen from "../components/ui/LoadingScreen";
import ErrorPage from "../pages/ErrorPage";
import { pathIntent, withPathIntent } from "../features/auth/pathIntent";

export default function Guard({
    children,
    role,
    requireVerified = true,
}) {
    const { user, loading, error, isAuthenticated } = useAuth();

    const location = useLocation();

    if (loading) {
        return <LoadingScreen fullPage message="Checking your session…" />;
    }

    if (error && !user) {
        return <ErrorPage status="session" />;
    }

    if (!isAuthenticated || !user) {
        return (
            <Navigate
                to="/login"
                state={{ from: location }}
                replace
            />
        );
    }

    if (requireVerified && !user.email_verified_at) {
        return <Navigate to={withPathIntent("/verify-email", pathIntent(location.search))} state={{ from: location }} replace />;
    }

    if (role && user.role !== role) {
        return <Navigate to="/forbidden" replace />;
    }

    return children;
}
