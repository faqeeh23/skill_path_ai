
import json
from pathlib import Path

from app.config import OLLAMA_TUTOR_MODEL
from app.services.llm_service import LLMService
from app.services.tutor_prompt_service import (
    TutorPromptService
)
from app.services.tutor_response_validator import (
    TutorResponseValidator
)
from app.services.tutor_service import TutorService


def main():

    input_path = (
        Path(__file__).resolve().parent
        / "context_builder_results.json"
    )

    if not input_path.exists():
        raise FileNotFoundError(
            "Run test_context_builder.py first."
        )

    with input_path.open(
        "r",
        encoding="utf-8"
    ) as file:

        contexts = json.load(file)

    print(f"Tutor model: {OLLAMA_TUTOR_MODEL}")
    tutor = TutorService(
        llm_service=LLMService(model=OLLAMA_TUTOR_MODEL),
        prompt_service=TutorPromptService(),
        response_validator=TutorResponseValidator()
    )

    # Start with three representative questions.
    selected_indexes = [2, 4, 8]

    results = []

    for index in selected_indexes:

        context = contexts[index]

        print("\n" + "=" * 60)

        print("Question:")
        print(context["question"])

        print("\nGenerating answer...", flush=True)

        try:

            result = tutor.answer(
                question=context["question"],
                prepared_context=context,
                lesson_title="HTML Fundamentals",
                skill_name="HTML"
            )

            print(json.dumps(
                result,
                ensure_ascii=False,
                indent=4
            ))

            results.append({
                "question": context["question"],
                **result
            })

        except Exception as error:

            print(f"FAILED: {error}")

            results.append({
                "question": context["question"],
                "status": "error",
                "error": str(error)
            })

    output_path = (
        Path(__file__).resolve().parent
        / "tutor_results.json"
    )

    with output_path.open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            results,
            file,
            ensure_ascii=False,
            indent=4
        )

    print("\nResults saved to tutor_results.json")

    if any(r["status"] == "error" for r in results):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
