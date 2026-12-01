import json
import time

from app.config import WHISPER_MODEL, WHISPER_DEVICE
from app.services.transcription_service import (
    TranscriptionService
)

service = TranscriptionService()

start_time = time.perf_counter()

result = service.transcribe(
    file_path="test.mp4",
    language="ar",
    hotwords=(
        "HTML, CSS, JavaScript, Visual Studio Code, "
        "DOCTYPE, head, body, div, span, paragraph, "
        "href, src, img, input, form, SVG, "
        "colspan, rowspan, attributes, tags, "
        "element, parent, child, table, button, "
        "heading, block, inline, iframe, script"
    )
)

elapsed_time = time.perf_counter() - start_time

result["model"] = WHISPER_MODEL
result["device"] = WHISPER_DEVICE
result["processing_time_seconds"] = round(elapsed_time, 2)

result["segments_count"] = len(result["segments"])

result["real_time_factor"] = round(
    elapsed_time / max(result["duration_seconds"], 1),
    3
)

print("\n" + "=" * 50)
print("TRANSCRIPTION RESULTS")
print("=" * 50)

print("Model:", result["model"])
print("Device:", result["device"])
print("Detected Language:", result["language"])
print("Video Duration:", result["duration_seconds"], "seconds")
print("Processing Time:", result["processing_time_seconds"], "seconds")
print("Segments Count:", result["segments_count"])
print("Real-Time Factor:", result["real_time_factor"])

print("\nTranscript:\n")
print(result["transcript"])

output_file = f"transcription_result_{WHISPER_MODEL}.json"

with open(
    output_file,
    "w",
    encoding="utf-8"
) as file:

    json.dump(
        result,
        file,
        ensure_ascii=False,
        indent=4
    )

print(f"\nResults saved to: {output_file}")