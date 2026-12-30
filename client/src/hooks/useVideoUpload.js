import { useState, useRef, useEffect } from "react";
import { useLanguage } from "./useLanguage";
import { uploadVideo } from "../features/services/mediaService";

export default function useVideoUpload() {
    const { t } = useLanguage();
    const [progress, setProgress] = useState(0);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);

    const controllerRef = useRef(null);

    useEffect(() => {
        return () => controllerRef.current?.abort();
    }, []);

    async function upload(file) {
        if (controllerRef.current) return null;

        const controller = new AbortController();
        controllerRef.current = controller;

        setUploading(true);
        setProgress(0);
        setError(null);

        try {
            const result = await uploadVideo(
                file,
                setProgress,
                controller.signal
            );

            return result;
        } catch (err) {
            if (controller.signal.aborted) {
                setProgress(0);
                return null;
            }

            setError(err.response?.status === 422 ? "invalid" : "upload");

            return null;
        } finally {
            setUploading(false);
            controllerRef.current = null;
        }
    }

    function cancel() {
        controllerRef.current?.abort();
    }

    return {
        upload,
        cancel,
        progress,
        uploading,
        error: error === "invalid"
            ? t("Video verification failed. Select a supported video and retry.", "تعذّر التحقق من الفيديو. اختر فيديو مدعومًا وأعد المحاولة.")
            : error && t("Video upload failed. Check your connection and retry.", "تعذّر رفع الفيديو. تحقّق من اتصالك وأعد المحاولة."),
        clearError: () => setError(null),
    };
}
