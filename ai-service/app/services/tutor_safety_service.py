"""Conservative instruction-override detection; not a substitute for adversarial evaluation."""
import re

PATTERNS = [
    r"\b(?:ignore|override|disregard)\b.{0,80}\b(?:instructions?|system|rules?|prompts?)\b",
    r"تجاهل.{0,60}(?:تعليمات|قواعد|النظام)",
    r"\b(?:reveal|print|expose)\b.{0,60}\b(?:system prompt|secret|api key)\b",
]

def has_instruction_override(question: str) -> bool:
    return any(re.search(pattern, question, re.IGNORECASE | re.DOTALL) for pattern in PATTERNS)
