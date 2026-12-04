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
            setValidationError("Unsupported video format.");
            return;
        }

        if (selectedFile.size === 0 || selectedFile.size > MAX_SIZE) {
            setValidationError("Select a video file up to 100 MB.");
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

                <span className="video-upload-title">Select lesson video</span>

                <span className="video-upload-hint">MP4, WebM or MOV up to 100 MB</span>

                <input
                    type="file"
                    accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                    onChange={handleFileChange}
                    disabled={disabled || uploading}
                />
            </label>

            {file && preview && (
                <div className="video-preview">
                    <video src={preview} controls preload="metadata" aria-label="Selected lesson video preview" />

                    <p>
                        <FontAwesomeIcon icon={faVideo} />
                        {" "}{file.name}
                    </p>
                </div>
            )}

            {uploading && (
                <div className="video-progress">
                    <progress aria-label="Video upload progress" value={progress} max={100} />

                    <span>{progress}%</span>

                    <button type="button" onClick={cancel}>
                        <FontAwesomeIcon icon={faXmark} />
                        {" "}Cancel
                    </button>
                </div>
            )}

            {(validationError || (file && error)) && (
                <p className="video-error" role="alert">
                    {validationError || error}
                </p>
            )}

            {uploaded && (
                <p className="video-success" role="status">
                    <FontAwesomeIcon icon={faCircleCheck} />
                    {" "}Video uploaded. Save the lesson to attach it.
                </p>
            )}

            {file && !uploaded && !uploading && <div className="sp-actions">
                <button type="button" className="btn btn-primary" disabled={disabled} onClick={handleUpload}>Upload video</button>
                <button type="button" className="btn btn-outline" disabled={disabled} onClick={clearSelection}>Clear selection</button>
                <span className="video-upload-hint">Upload or clear the selected file to save the lesson.</span>
            </div>}
        </div>
    );
}
