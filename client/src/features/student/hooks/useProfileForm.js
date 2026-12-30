import { useLanguage } from "../../../hooks/useLanguage.js";
import { useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { updateProfile } from "../../services/authService";

export function useProfileForm() {
    const { t } = useLanguage();
    const { user, refreshUser } = useAuth();

    const [editedName, setEditedName] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const name = editedName ?? user?.name ?? "";

    function setName(value) {
        setEditedName(value);
        setMessage("");
        setError("");
    }

    async function saveProfile(e) {
        e.preventDefault();

        if (loading) return;

        setMessage("");
        setError("");
        const trimmedName = name.trim();

        if (!trimmedName) {
            setError(t("Enter your display name.", "أدخل اسمك المعروض."));
            return;
        }

        try {
            setLoading(true);

            const result = await updateProfile({
                name: trimmedName,
            });

            await refreshUser();

            setEditedName(null);
            setMessage(t(result.message, "تم تحديث ملفك الشخصي."));

        } catch (err) {
            setError(
                err.response?.data?.errors?.name?.[0] ||
                err.response?.data?.message ||
                t("Unable to update your profile.", "تعذّر تحديث ملفك الشخصي.")
            );

        } finally {
            setLoading(false);
        }
    }

    return {
        name,
        setName,
        message,
        error,
        loading,
        saveProfile,
    };
}
