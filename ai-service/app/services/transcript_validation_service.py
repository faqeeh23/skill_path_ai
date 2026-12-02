import math


def _is_finite_number(value: object) -> bool:
    return type(value) is int or (type(value) is float and math.isfinite(value))


def _read_segments(document: object, label: str, errors: list[str]) -> list:
    if not isinstance(document, dict) or not isinstance(document.get("segments"), list):
        errors.append(f"{label} must contain a segment list.")
        return []
    return document["segments"]


class TranscriptValidationService:
    def validate(self, original: dict, refined: dict) -> dict:
        errors = []
        warnings = []
        original_segments = _read_segments(original, "Original transcript", errors)
        refined_segments = _read_segments(refined, "Refined transcript", errors)
        original = original if isinstance(original, dict) else {}
        refined = refined if isinstance(refined, dict) else {}

        original_text = original.get("transcript")
        if not isinstance(original_text, str):
            errors.append("Original transcript text must be a string.")
        elif original_text != refined.get("transcript"):
            errors.append("Original transcript was modified.")

        duration = original.get("duration_seconds")
        refined_duration = refined.get("duration_seconds")
        valid_duration = _is_finite_number(duration) and duration >= 0
        if not valid_duration:
            errors.append("Original video duration must be a finite, non-negative number.")
        elif not _is_finite_number(refined_duration) or duration != refined_duration:
            errors.append("Video duration was modified.")

        if len(original_segments) != len(refined_segments):
            errors.append("Segment count mismatch.")

        changed_segments = unchanged_segments = unclear_segments = 0
        refined_texts = []
        for index, target in enumerate(refined_segments, start=1):
            corrected = target.get("refined_text") if isinstance(target, dict) else None
            if not isinstance(corrected, str) or not corrected.strip():
                errors.append(f"Segment {index}: Refined text is missing, empty, or invalid.")
                continue
            refined_texts.append(corrected)
            if "[unclear]" in corrected.casefold():
                unclear_segments += 1
                warnings.append(f"Segment {index}: Contains [unclear].")

        for index, source in enumerate(original_segments, start=1):
            if not isinstance(source, dict):
                errors.append(f"Segment {index}: Original segment must be an object.")
                continue

            start, end, raw = source.get("start"), source.get("end"), source.get("text")
            if (
                not _is_finite_number(start)
                or not _is_finite_number(end)
                or start < 0
                or end <= start
                or (valid_duration and end > duration)
            ):
                errors.append(f"Segment {index}: Invalid timestamps.")
            if not isinstance(raw, str):
                errors.append(f"Segment {index}: Original text must be a string.")

            if index > len(refined_segments) or not isinstance(refined_segments[index - 1], dict):
                continue
            target = refined_segments[index - 1]
            for field in ("start", "end", "text"):
                value = target.get(field)
                if source.get(field) != value or (field != "text" and not _is_finite_number(value)):
                    errors.append(f"Segment {index}: {field} was modified.")

            corrected = target.get("refined_text")
            if not isinstance(raw, str) or not isinstance(corrected, str) or not corrected.strip():
                continue
            if corrected == raw:
                unchanged_segments += 1
            else:
                changed_segments += 1

            if raw.strip():
                ratio = len(corrected.strip()) / len(raw.strip())
                if ratio < 0.5 or ratio > 1.5:
                    warnings.append(f"Segment {index}: Refined-to-original length ratio is {ratio:.2f}.")

        if len(refined_texts) != len(refined_segments) or refined.get("refined_transcript") != " ".join(refined_texts):
            errors.append("Refined transcript does not match the combined refined segments.")

        return {
            "is_valid": not errors,
            "requires_review": True,
            "original_segments_count": len(original_segments),
            "refined_segments_count": len(refined_segments),
            "changed_segments": changed_segments,
            "unchanged_segments": unchanged_segments,
            "unclear_segments": unclear_segments,
            "errors_count": len(errors),
            "warnings_count": len(warnings),
            "errors": errors,
            "warnings": warnings,
        }
