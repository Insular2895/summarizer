"""Google Gemini."""

from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types

from src.config.paths import project_path
from src.domains.costs.call_meter_service import CallMeter
from src.domains.costs.cost_contract import CallRequest, CostRefusedError, TokenUsage
from src.domains.models.model_contract import (
    LLMError,
    LLMInvalidJsonError,
    LLMQuotaError,
    ModelConfig,
)
from src.providers.http_transport import input_tokens_at_most
from src.providers.metering import create_meter
from src.providers.model_override import effective_model_config
from src.providers.rate_limiter import RateLimiter

OUTPUT_COUNTS = ("candidates_token_count", "thoughts_token_count")


class GeminiError(LLMError):
    pass


class GeminiInvalidJsonError(LLMInvalidJsonError, GeminiError):
    """Gemini returned media successfully, but its structured output is unusable."""


class GeminiQuotaError(LLMQuotaError, GeminiError):
    """Gemini cannot continue because the current project quota is exhausted."""


@dataclass
class GeminiClient:
    api_key: str | None = None
    timeout_seconds: int = 120
    retries: int = 2
    rate_limiter: RateLimiter | None = None
    meter: CallMeter | None = None

    def __post_init__(self) -> None:
        load_dotenv(project_path(".env"))
        key = self.api_key or os.getenv("GEMINI_API_KEY")
        if not key:
            raise GeminiError("GEMINI_API_KEY is missing. Create a local .env from .env.example.")
        self._client = genai.Client(api_key=key)
        self.rate_limiter = self.rate_limiter or RateLimiter()
        self.meter = self.meter or create_meter()

    def generate(self, prompt: str, content: str, model_config: ModelConfig) -> str:
        model_config = effective_model_config(model_config)
        request = f"{prompt.strip()}\n\n---\n\nCONTENU A ANALYSER :\n\n{content.strip()}"
        settings = types.GenerateContentConfig(
            temperature=model_config.temperature,
            max_output_tokens=model_config.max_output_tokens,
        )
        return self._send(request, settings, model_config, input_tokens_at_most(request), "Gemini")

    def generate_multimodal_json(
        self,
        prompt: str,
        content: str,
        image_paths: list[Path],
        model_config: ModelConfig,
    ) -> dict[str, Any]:
        model_config = effective_model_config(model_config)
        if not image_paths:
            raise GeminiError("At least one evidence image is required.")
        parts: list[types.Part] = [
            types.Part.from_text(text=f"{prompt.strip()}\n\n---\n\n{content.strip()}")
        ]
        image_bytes = 0
        for path in image_paths:
            if path.suffix.lower() != ".png":
                raise GeminiError(f"Only PNG evidence is accepted: {path}")
            payload = path.read_bytes()
            image_bytes += len(payload)
            parts.append(types.Part.from_bytes(data=payload, mime_type="image/png"))
        if image_bytes > 30 * 1024 * 1024:
            raise GeminiError("Evidence packet images exceed the 30 MB request budget.")

        settings = types.GenerateContentConfig(
            temperature=model_config.temperature,
            max_output_tokens=model_config.max_output_tokens,
            response_mime_type="application/json",
        )
        contents = [types.Content(role="user", parts=parts)]
        at_most = input_tokens_at_most(prompt + content, image_paths)
        text = self._send(contents, settings, model_config, at_most, "Gemini multimodal")
        try:
            return _parse_json_object(text)
        except (GeminiError, json.JSONDecodeError) as exc:
            raise GeminiInvalidJsonError(f"Gemini returned invalid JSON: {exc}") from exc

    def _send(
        self,
        contents: Any,
        settings: types.GenerateContentConfig,
        model_config: ModelConfig,
        max_input_tokens: int,
        label: str,
    ) -> str:
        """Répète une panne passagère. Un quota épuisé ou un refus de coût arrête tout de suite."""
        call = CallRequest(
            "gemini",
            model_config.model,
            model_config.name,
            max_input_tokens,
            model_config.max_output_tokens,
        )
        last_error: Exception | None = None
        for attempt in range(self.retries + 1):
            try:
                return self._send_once(contents, settings, call)
            except CostRefusedError:
                raise
            except Exception as exc:
                last_error = exc
                if _is_quota_exhaustion(exc) or attempt >= self.retries:
                    break
                time.sleep(2**attempt)
        error_type = GeminiQuotaError if _is_quota_exhaustion(last_error) else GeminiError
        raise error_type(f"{label} request failed: {last_error}") from last_error

    def _send_once(
        self, contents: Any, settings: types.GenerateContentConfig, call: CallRequest
    ) -> str:
        assert self.rate_limiter is not None and self.meter is not None
        self.rate_limiter.wait()
        with self.meter.attempt(call) as opened:
            try:
                response = self._client.models.generate_content(
                    model=call.model, contents=contents, config=settings
                )
            except Exception as exc:
                if 400 <= int(getattr(exc, "code", 0) or 0) < 500:
                    opened.rejected()
                raise
            usage = _announced_usage(response)
            if usage is not None:
                opened.used(usage)
            text = (response.text or "").strip()
            if not text:
                raise GeminiError("Gemini returned an empty response.")
            return text


def _announced_usage(response: Any) -> TokenUsage | None:
    """Les jetons de réflexion sont facturés comme de la sortie."""
    usage = getattr(response, "usage_metadata", None)
    entry = getattr(usage, "prompt_token_count", None)
    if not isinstance(entry, int):
        return None
    produced = [getattr(usage, name, None) for name in OUTPUT_COUNTS]
    return TokenUsage(entry, sum(count for count in produced if isinstance(count, int)))


def _parse_json_object(text: str) -> dict[str, Any]:
    candidate = text.strip()
    if candidate.startswith("```"):
        candidate = candidate.removeprefix("```json").removeprefix("```")
        candidate = candidate.removesuffix("```").strip()
    value = json.loads(candidate)
    if not isinstance(value, dict):
        raise GeminiError("Gemini JSON response must be an object.")
    return value


def _is_quota_exhaustion(error: object) -> bool:
    """Recognize hard quota failures so callers do not waste retries or requests."""
    message = str(error).lower()
    return (
        "resource_exhausted" in message
        or "quota exceeded" in message
        or "quota metric" in message
        or "free_tier_requests" in message
    )
