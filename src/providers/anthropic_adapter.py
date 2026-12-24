"""Anthropic, API Messages."""

from __future__ import annotations

import base64
import json
import os
import urllib.error
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from src.config.paths import project_path
from src.domains.costs.call_meter_service import CallMeter
from src.domains.costs.cost_contract import CallRequest
from src.domains.models.model_contract import (
    LLMError,
    LLMInvalidJsonError,
    LLMQuotaError,
    ModelConfig,
)
from src.providers.http_transport import TRANSPORT_ERRORS, input_tokens_at_most, post_json
from src.providers.metering import create_meter
from src.providers.model_override import effective_model_config
from src.providers.openai_adapter import OpenAICompatibleClient


class AnthropicClient(OpenAICompatibleClient):
    """Anthropic Messages API adapter, kept dependency-free like the generic adapter."""

    def __init__(self, meter: CallMeter | None = None) -> None:
        load_dotenv(project_path(".env"))
        self.meter = meter or create_meter()
        self.api_key = os.getenv("LLM_API_KEY") or os.getenv("ANTHROPIC_API_KEY", "")
        self.base_url = os.getenv("LLM_BASE_URL", "https://api.anthropic.com/v1").rstrip("/")
        self.timeout = int(os.getenv("LLM_TIMEOUT_SECONDS", "120"))
        if not self.api_key:
            raise LLMError("LLM_API_KEY or ANTHROPIC_API_KEY is required for Anthropic.")

    def _request(
        self, payload: dict[str, Any], model_config: ModelConfig, max_input_tokens: int
    ) -> dict[str, Any]:
        model_config = effective_model_config(model_config)
        payload["model"] = model_config.model
        call = CallRequest(
            "anthropic",
            model_config.model,
            model_config.name,
            max_input_tokens,
            model_config.max_output_tokens,
        )
        try:
            raw = post_json(
                self.meter,
                call,
                f"{self.base_url}/messages",
                payload,
                {"x-api-key": self.api_key, "anthropic-version": "2023-06-01"},
                self.timeout,
                ("input_tokens", "output_tokens"),
            )
        except TRANSPORT_ERRORS as exc:
            if isinstance(exc, urllib.error.HTTPError) and exc.code == 429:
                raise LLMQuotaError(f"Anthropic quota or rate limit reached: {exc}") from exc
            raise LLMError(f"Anthropic request failed: {exc}") from exc
        if not isinstance(raw, dict):
            raise LLMError("Anthropic returned an invalid response.")
        return raw

    def generate(self, prompt: str, content: str, model_config: ModelConfig) -> str:
        response = self._request(
            {
                "max_tokens": model_config.max_output_tokens,
                "temperature": model_config.temperature,
                "messages": [{"role": "user", "content": f"{prompt}\n\n{content}"}],
            },
            model_config,
            input_tokens_at_most(prompt + content),
        )
        return _extract_anthropic_text(response)

    def generate_multimodal_json(
        self,
        prompt: str,
        content: str,
        image_paths: list[Path],
        model_config: ModelConfig,
    ) -> dict[str, Any]:
        parts: list[dict[str, Any]] = [{"type": "text", "text": f"{prompt}\n\n{content}"}]
        for path in image_paths:
            parts.append(
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": "image/png",
                        "data": base64.b64encode(path.read_bytes()).decode("ascii"),
                    },
                }
            )
        response = self._request(
            {
                "max_tokens": model_config.max_output_tokens,
                "temperature": model_config.temperature,
                "messages": [{"role": "user", "content": parts}],
            },
            model_config,
            input_tokens_at_most(prompt + content, image_paths),
        )
        text = _extract_anthropic_text(response)
        try:
            value = json.loads(text.removeprefix("```json").removesuffix("```").strip())
        except json.JSONDecodeError as exc:
            raise LLMInvalidJsonError(f"Anthropic returned invalid JSON: {exc}") from exc
        if not isinstance(value, dict):
            raise LLMInvalidJsonError("Anthropic JSON response must be an object.")
        return value


def _extract_anthropic_text(response: dict[str, Any]) -> str:
    try:
        text = "".join(
            str(block["text"]) for block in response["content"] if block.get("type") == "text"
        )
    except (KeyError, TypeError) as exc:
        raise LLMError(f"Invalid Anthropic response: {response}") from exc
    if not text.strip():
        raise LLMError("Anthropic returned an empty response.")
    return text.strip()
