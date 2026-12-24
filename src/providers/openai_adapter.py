"""Tout service compatible avec l'API d'OpenAI, y compris local."""

from __future__ import annotations

import base64
import json
import os
import time
import urllib.error
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from src.config.paths import project_path
from src.domains.costs import CallMeter, CallRequest
from src.domains.models import LLMError, LLMInvalidJsonError, LLMQuotaError, ModelConfig
from src.providers.http_transport import TRANSPORT_ERRORS, input_tokens_at_most, post_json
from src.providers.metering import create_meter
from src.providers.model_override import effective_model_config

MAX_ATTEMPTS = 3
PASSING_CODES = {408, 409, 429}
USAGE_KEYS = ("prompt_tokens", "completion_tokens")


class OpenAICompatibleClient:
    """Small dependency-free client for OpenAI-compatible chat APIs."""

    def __init__(self, meter: CallMeter | None = None) -> None:
        load_dotenv(project_path(".env"))
        self.meter = meter or create_meter()
        provider = os.getenv("LLM_PROVIDER", "openai_compatible").strip().lower()
        provider_keys = {
            "mistral": "MISTRAL_API_KEY",
            "openrouter": "OPENROUTER_API_KEY",
        }
        self.api_key = (
            os.getenv("LLM_API_KEY")
            or os.getenv(provider_keys.get(provider, ""), "")
            or os.getenv("OPENAI_API_KEY", "")
        )
        default_urls = {
            "openai": "https://api.openai.com/v1",
            "openai_compatible": "https://api.openai.com/v1",
            "mistral": "https://api.mistral.ai/v1",
            "openrouter": "https://openrouter.ai/api/v1",
            "ollama": "http://localhost:11434/v1",
            "lm_studio": "http://localhost:1234/v1",
            "vllm": "http://localhost:8000/v1",
        }
        self.base_url = os.getenv("LLM_BASE_URL", "").strip() or default_urls.get(
            provider, "https://api.openai.com/v1"
        )
        self.base_url = self.base_url.rstrip("/")
        self.timeout = int(os.getenv("LLM_TIMEOUT_SECONDS", "120"))
        if "api.openai.com" in self.base_url and not self.api_key:
            raise LLMError("LLM_API_KEY or OPENAI_API_KEY is required for OpenAI.")

    def generate(self, prompt: str, content: str, model_config: ModelConfig) -> str:
        model_config = effective_model_config(model_config)
        request = f"{prompt.strip()}\n\n---\n\nCONTENU A ANALYSER :\n\n{content.strip()}"
        payload = {
            "model": model_config.model,
            "messages": [{"role": "user", "content": request}],
            "temperature": model_config.temperature,
            "max_tokens": model_config.max_output_tokens,
        }
        response = self._request(payload, model_config, input_tokens_at_most(request))
        return _extract_openai_text(response)

    def generate_multimodal_json(
        self,
        prompt: str,
        content: str,
        image_paths: list[Path],
        model_config: ModelConfig,
    ) -> dict[str, Any]:
        model_config = effective_model_config(model_config)
        text = f"{prompt.strip()}\n\n{content.strip()}"
        parts: list[dict[str, Any]] = [{"type": "text", "text": text}]
        for path in image_paths:
            encoded = base64.b64encode(path.read_bytes()).decode("ascii")
            parts.append(
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:image/png;base64,{encoded}"},
                }
            )
        payload = {
            "model": model_config.model,
            "messages": [{"role": "user", "content": parts}],
            "temperature": model_config.temperature,
            "max_tokens": model_config.max_output_tokens,
            "response_format": {"type": "json_object"},
        }
        response = self._request(payload, model_config, input_tokens_at_most(text, image_paths))
        return _parse_json(_extract_openai_text(response))

    def _request(
        self, payload: dict[str, Any], model_config: ModelConfig, max_input_tokens: int
    ) -> dict[str, Any]:
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        call = CallRequest(
            "openai_compatible",
            model_config.model,
            model_config.name,
            max_input_tokens,
            model_config.max_output_tokens,
        )
        url = f"{self.base_url}/chat/completions"
        attempt = 0
        while True:
            try:
                raw = post_json(self.meter, call, url, payload, headers, self.timeout, USAGE_KEYS)
                break
            except TRANSPORT_ERRORS as error:
                attempt += 1
                if attempt == MAX_ATTEMPTS or not _is_passing(error):
                    raise _provider_error(error) from error
                time.sleep(2 ** (attempt - 1))
        if not isinstance(raw, dict):
            raise LLMError("OpenAI-compatible provider returned an invalid response.")
        return raw


def _is_passing(error: Exception) -> bool:
    """Une coupure ou une surcharge peut passer ; une demande refusée le restera."""
    if not isinstance(error, urllib.error.HTTPError):
        return True
    return error.code in PASSING_CODES or error.code >= 500


def _provider_error(error: Exception) -> LLMError:
    if not isinstance(error, urllib.error.HTTPError):
        return LLMError(f"AI provider request failed: {error}")
    if error.code == 429:
        return LLMQuotaError(f"AI provider quota or rate limit reached: {error}")
    if _is_passing(error):
        return LLMError(f"AI provider request failed: {error}")
    message = error.read().decode("utf-8", errors="replace")
    if error.code in {401, 403}:
        return LLMError(f"AI provider authentication failed: {message}")
    return LLMError(f"AI provider request failed: {message}")


def _extract_openai_text(response: dict[str, Any]) -> str:
    try:
        content = response["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMError(f"Invalid OpenAI-compatible response: {response}") from exc
    if isinstance(content, list):
        content = "".join(str(part.get("text", "")) for part in content if isinstance(part, dict))
    text = str(content or "").strip()
    if not text:
        raise LLMError("AI provider returned an empty response.")
    return text


def _parse_json(text: str) -> dict[str, Any]:
    candidate = text.strip()
    if candidate.startswith("```"):
        candidate = candidate.removeprefix("```json").removeprefix("```")
        candidate = candidate.removesuffix("```").strip()
    try:
        value = json.loads(candidate)
    except json.JSONDecodeError as exc:
        raise LLMInvalidJsonError(f"AI provider returned invalid JSON: {exc}") from exc
    if not isinstance(value, dict):
        raise LLMInvalidJsonError("AI provider JSON response must be an object.")
    return value
