import { useLanguage } from "../../hooks/useLanguage";
import { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faCloudArrowUp,
    faVideo,
    faCircleCheck,
    faXmark,
} from "@fortawesome/free-solid-svg-icons";

import useVideoUpload from "../../hooks/useVideoUpload";
import "./VideoUploader.css";

const MAX_SIZE = 100_000_000;

const ALLOWED_TYPES = [
    "video/mp4",
    "video/webm",
    "video/quicktime",
];

export default function VideoUploader({ disabled, onPendingChange, onUploadSuccess, uploadOnSelect = false }) {
    const { t } = useLanguage();
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [validationError, setValidationError] = useState(null);
    const [uploaded, setUploaded] = useState(false);

    const {
        upload,
        cancel,
        progress,
        uploading,
        error,
        clearError,
    } = useVideoUpload();

    useEffect(() => {
        if (preview) return () => URL.revokeObjectURL(preview);
    }, [preview]);

    function handleFileChange(event) {
        const selectedFile = event.target.files?.[0];
        event.target.value = "";

        if (!selectedFile) return;

        setValidationError(null);
        clearError();

        if (!ALLOWED_TYPES.includes(selectedFile.type) && (selectedFile.type || !/\.(mp4|webm|mov)$/i.test(selectedFile.name))) {
            setValidationError("format");
            return;
        }

        if (selectedFile.size === 0 || selectedFile.size > MAX_SIZE) {
            setValidationError("size");
            return;
        }

        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setUploaded(false);
        onPendingChange(true);
        if (uploadOnSelect) void uploadSelectedFile(selectedFile);
    }

    function clearSelection() {
        setFile(null);
        setPreview(null);
        setValidationError(null);
        clearError();
        onPendingChange(false);
    }

    async function handleUpload() {
        if (!file || disabled || uploading || uploaded) return;
        await uploadSelectedFile(file);
    }

    async function uploadSelectedFile(selectedFile) {
        setValidationError(null);
        const result = await upload(selectedFile);

        if (result) {
            setUploaded(true);
            onUploadSuccess(result);
            onPendingChange(false);
        }
    }

    return (
        <div className="video-uploader">
            <label className="video-upload-zone">
                <FontAwesomeIcon icon={faCloudArrowUp} />

                <span className="video-upload-title">{t("Select lesson video", "اختر فيديو الدرس")}</span>

                <span className="video-upload-hint">{t("MP4, WebM or MOV up to 100 MB", "ملف MP4 أو WebM أو MOV بحجم يصل إلى 100 ميغابايت")}</span>

                <input
                    type="file"
                    accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                    onChange={handleFileChange}
                    disabled={disabled || uploading}
                />
            </label>

            {file && preview && (
                <div className="video-preview">
                    <video src={preview} controls preload="metadata" aria-label={t("Selected lesson video preview", "معاينة الفيديو المحدد")} />

                    <p>
                        <FontAwesomeIcon icon={faVideo} />
                        {" "}{file.name}
                    </p>
                </div>
            )}

            {uploading && (
                <div className="video-progress">
                    <progress aria-label={t("Video upload progress", "تقدّم رفع الفيديو")} value={progress} max={100} />

                    <span>{progress}%</span>

                    <button type="button" onClick={cancel}>
                        <FontAwesomeIcon icon={faXmark} />
                        {" "}{t("Cancel", "إلغاء")}
                    </button>
                </div>
            )}

            {(validationError || (file && error)) && (
                <p className="video-error" role="alert">
                    {validationError === "format" ? t("Unsupported video format.", "صيغة الفيديو غير مدعومة.")
                        : validationError === "size" ? t("Select a video file up to 100 MB.", "اختر ملف فيديو غير فارغ بحجم لا يتجاوز 100 ميغابايت.")
                        : error}
                </p>
            )}

            {uploaded && (
                <p className="video-success" role="status">
                    <FontAwesomeIcon icon={faCircleCheck} />
                    {" "}{t("Video uploaded. Save the lesson to attach it.", "اكتمل رفع الفيديو. احفظ الدرس لإرفاقه.")}
                </p>
            )}

            {file && !uploaded && !uploading && <div className="sp-actions">
                <button type="button" className="btn btn-primary" disabled={disabled} onClick={handleUpload}>{t("Upload video", "رفع الفيديو")}</button>
                <button type="button" className="btn btn-outline" disabled={disabled} onClick={clearSelection}>{t("Clear selection", "إلغاء الاختيار")}</button>
                <span className="video-upload-hint">{t("Upload or clear the selected file to save the lesson.", "ارفع الملف أو ألغِ اختياره لحفظ الدرس.")}</span>
            </div>}
        </div>
    );
}
