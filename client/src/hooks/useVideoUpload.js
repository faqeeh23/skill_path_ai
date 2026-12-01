import { useState, useRef, useEffect } from "react";
import { uploadVideo } from "../features/services/mediaService";

export default function useVideoUpload() {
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

            setError(
                err.response?.data?.error?.message ||
                err.response?.data?.message ||
                "Video upload failed."
            );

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
        error,
        clearError: () => setError(null),
    };
}
