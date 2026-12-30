
from time import perf_counter

from app.services.llm_service import LLMService
from app.services.tutor_prompt_service import (
    TutorPromptService
)
from app.services.tutor_response_validator import (
    TutorResponseValidator
)


class TutorService:

    def __init__(
        self,
        llm_service: LLMService,
        prompt_service: TutorPromptService,
        response_validator: TutorResponseValidator
    ):

        self.llm_service = llm_service
        self.prompt_service = prompt_service
        self.response_validator = response_validator

    def answer(
        self,
        question: str,
        prepared_context: dict,
        lesson_title: str,
        skill_name: str,
        history: list[dict] | None = None,
    ) -> dict:

        started_at = perf_counter()

        if not question.strip():
            raise ValueError("Question cannot be empty.")

        from app.services.tutor_safety_service import has_instruction_override
        if has_instruction_override(question):
            return {
                "answer": "يمكنني المساعدة في محتوى الدرس فقط." if any("\u0600" <= char <= "\u06ff" for char in question) else "I can help with lesson content only.",
                "status": "insufficient_context", "sources": [],
                "lesson_id": prepared_context["lesson_id"],
                "content_version": prepared_context["content_version"],
                "metrics": {"llm_seconds": 0, "total_seconds": round(perf_counter() - started_at, 3)},
            }

        insufficient = ("لم أجد محتوى كافياً للإجابة عن هذا السؤال."
                        if any("\u0600" <= char <= "\u06ff" for char in question)
                        else "Insufficient lesson context.")
        if not prepared_context["has_context"]:

            return {
                "answer": insufficient,
                "status": "insufficient_context",
                "sources": [],
                "metrics": {
                    "llm_seconds": 0,
                    "total_seconds": round(
                        perf_counter() - started_at, 3
                    )
                }
            }

        prompt_data = self.prompt_service.build(
            question=question,
            context=prepared_context.get("excerpts") or prepared_context["context"],
            lesson_title=lesson_title,
            skill_name=skill_name,
            history=history,
        )

        llm_started = perf_counter()

        raw_response = self.llm_service.generate(
            prompt=prompt_data["prompt"],
            system_prompt=prompt_data["system_prompt"],
            temperature=0,
            response_schema=self.response_validator.response_schema(prepared_context["sources"]),
            max_output_tokens=256,
        )

        llm_seconds = perf_counter() - llm_started

        result = self.response_validator.validate(
            raw_response=raw_response,
            available_sources=prepared_context["sources"]
        )
        if result["status"] == "insufficient_context":
            # An abstention has no supporting citations. Do not present unsupported
            # model commentary as a lesson answer.
            result["answer"] = insufficient

        return {
            **result,
            "lesson_id": prepared_context["lesson_id"],
            "content_version": (
                prepared_context["content_version"]
            ),
            "metrics": {
                "llm_seconds": round(llm_seconds, 3),
                "total_seconds": round(
                    perf_counter() - started_at, 3
                ),
                "context_chars": (
                    prepared_context["context_chars"]
                )
            }
        }
