import json
from pathlib import Path

from app.services.transcript_validation_service import TranscriptValidationService


def main() -> int:
    directory = Path(__file__).resolve().parent
    original_path = directory / "transcription_result_large-v3-turbo.json"
    refined_path = directory / "transcription_result_large-v3-turbo_refined.json"
    report_path = directory / "transcript_validation_report.json"

    original = json.loads(original_path.read_text(encoding="utf-8-sig"))
    refined = json.loads(refined_path.read_text(encoding="utf-8-sig"))
    report = TranscriptValidationService().validate(original=original, refined=refined)

    formatted = json.dumps(report, ensure_ascii=False, indent=4)
    print(formatted)
    report_path.write_text(formatted + "\n", encoding="utf-8")
    return 0 if report["is_valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
