# Video processing lifecycle

The authenticated HTTP router validates input and delegates to ProcessingCoordinator. The coordinator owns bounded admission and a cross-process lease from queue acceptance until completion. Only its lease owner may publish processing failure. Durable artifacts are anchored to the AI service directory, independent of the launch directory.

States: not_started → queued → processing → completed or failed. A queued/processing state without a live lease is interrupted and can resume. Failed work stays failed until an explicit processing request requests a retry. Polling never starts another attempt over an active worker, or reads a previous failure as a new failure after admission.

Laravel polls state before dispatch. A pipeline failure becomes a visible domain failure with a retry action. Transport failures retain normal queue backoff and display a service-unavailable explanation. Version activation remains atomic and does not publish the lesson.

Whisper runs in 60-second audio windows. Each completed window is atomically saved before moving on. Retries reuse saved windows, preserve absolute timestamps, then resume refinement batches and indexing checkpoints. Transcription percentage describes completed audio, not the entire pipeline. Maximum recording duration is two hours and the existing download limit is 512 MiB. Native ASR output requires instructor review, including boundaries between audio windows.

Transcript text is excluded from process logs. Logging cannot become a dependency on a Windows console's ability to encode Arabic. The regression suite includes a strict cp1252 console, failure in the second audio window, duplicate dispatch, capacity limits, interrupted workers, explicit retries, stale activation and terminal model failures.

Run FastAPI on the private loopback interface. Run one dedicated video queue worker: `php artisan queue:work ai --queue=video-processing --timeout=60 --tries=250`. Other AI tasks use a separate worker. Keep the artifact directory on persistent storage. Stop workers gracefully during routine deployment so current windows can finish; already completed windows survive a forced interruption.
