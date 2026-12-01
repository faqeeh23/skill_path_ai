import axios from "axios";
import api from "./api";
import { getCsrfCookie } from "./authService";

export async function getVideoUploadSignature(signal) {
    await getCsrfCookie(signal);
    const response = await api.post(
        "/api/media/videos/signature",
        {},
        { signal }
    );

    return response.data;
}

export async function uploadVideo(file, onProgress, signal) {
    const signedData = await getVideoUploadSignature(signal);

    const formData = new FormData();

    formData.append("file", file);
    formData.append("api_key", signedData.api_key);
    formData.append("timestamp", signedData.timestamp);
    formData.append("signature", signedData.signature);
    formData.append("public_id", signedData.public_id);
    formData.append("type", signedData.type);
    formData.append("overwrite", signedData.overwrite);
    formData.append("allowed_formats", signedData.allowed_formats);

    const response = await axios.post(
        signedData.upload_url,
        formData,
        {
            signal,
            withCredentials: false,
            withXSRFToken: false,

            onUploadProgress: (event) => {
                if (event.total) {
                    const progress = Math.round(
                        (event.loaded * 100) / event.total
                    );

                    onProgress?.(Math.min(progress, 99));
                }
            },
        }
    );

    const { public_id, version, format } = response.data;
    if (public_id !== signedData.public_id || !Number.isInteger(version) || version < 1 || !["mp4", "webm", "mov"].includes(format)) {
        throw new Error("The upload did not return a valid lesson video reference.");
    }
    const verifiedVideo = await verifyVideo(public_id, signal);
    onProgress?.(100);

    return verifiedVideo;
}

export async function verifyVideo(publicId, signal) {
    const response = await api.post(
        "/api/media/videos/verify",
        {
            public_id: publicId,
        },
        { signal }
    );

    return response.data.video;
}
