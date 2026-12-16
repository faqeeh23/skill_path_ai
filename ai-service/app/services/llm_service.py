import httpx

from app.config import (
    OLLAMA_BASE_URL,
    OLLAMA_MODEL,
    OLLAMA_TIMEOUT
)


class LLMService:

    def __init__(self, model: str | None = None):
        self.base_url = OLLAMA_BASE_URL.rstrip("/")
        self.model = model or OLLAMA_MODEL
        self.timeout = OLLAMA_TIMEOUT

    def generate(
        self,
        prompt: str,
        system_prompt: str | None = None,
        temperature: float = 0.2,
        *,
        response_schema: dict | None = None,
        max_output_tokens: int | None = None,
        context_window: int | None = None,
    ) -> str:

        messages = []

        if system_prompt:
            messages.append({
                "role": "system",
                "content": system_prompt
            })

        messages.append({
            "role": "user",
            "content": prompt
        })

        payload = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "think": False,
            "options": {
                "temperature": temperature
            }
        }

        if response_schema is not None:
            payload["format"] = response_schema
        if max_output_tokens is not None:
            payload["options"]["num_predict"] = max_output_tokens
        if context_window is not None:
            payload["options"]["num_ctx"] = context_window

        try:

            response = httpx.post(
                f"{self.base_url}/api/chat",
                json=payload,
                timeout=self.timeout
            )

            response.raise_for_status()

            data = response.json()
            if max_output_tokens is not None and data.get("done_reason") == "length":
                raise RuntimeError("Ollama reached the response token limit before finishing.")

            content = data["message"]["content"].strip()

            if not content:
                raise RuntimeError("LLM returned an empty response.")

            return content

        except httpx.TimeoutException as error:
            raise RuntimeError(
                "Ollama request timed out."
            ) from error

        except httpx.ConnectError as error:
            raise RuntimeError(
                "Could not connect to Ollama."
            ) from error

        except httpx.HTTPStatusError as error:
            raise RuntimeError(
                f"Ollama API error: {error.response.text}"
            ) from error
