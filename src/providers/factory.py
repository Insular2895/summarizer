"""Choisit le fournisseur configuré."""

from __future__ import annotations

import os

from dotenv import load_dotenv

from src.config.paths import project_path
from src.domains.costs.call_meter_service import CallMeter
from src.domains.models.model_contract import LLMClient, LLMError
from src.providers.anthropic_adapter import AnthropicClient
from src.providers.gemini_adapter import GeminiClient
from src.providers.openai_adapter import OpenAICompatibleClient


def create_llm_client(meter: CallMeter | None = None) -> LLMClient:
    load_dotenv(project_path(".env"))
    provider = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    if provider in {"", "auto"}:
        provider = _detect_provider()
        # Downstream adapters use this resolved value for provider-specific defaults.
        os.environ["LLM_PROVIDER"] = provider
    if provider == "gemini":
        return GeminiClient(meter=meter)
    if provider in {
        "openai",
        "openai_compatible",
        "mistral",
        "openrouter",
        "ollama",
        "lm_studio",
        "vllm",
    }:
        return OpenAICompatibleClient(meter=meter)
    if provider == "anthropic":
        return AnthropicClient(meter=meter)
    raise LLMError(
        f"Unknown LLM_PROVIDER={provider!r}. Use gemini, openai_compatible or anthropic."
    )


def _detect_provider() -> str:
    """Select the first configured provider; empty keys never activate a provider."""
    if _configured("GEMINI_API_KEY"):
        return "gemini"
    if _configured("ANTHROPIC_API_KEY"):
        return "anthropic"
    if _configured("MISTRAL_API_KEY"):
        return "mistral"
    if _configured("OPENROUTER_API_KEY"):
        return "openrouter"
    if _configured("OPENAI_API_KEY") or _configured("LLM_API_KEY"):
        return "openai_compatible"
    return "gemini"


def _configured(name: str) -> bool:
    value = os.getenv(name, "").strip().lower()
    return bool(value) and value not in {
        "your_api_key_here",
        "your_provider_api_key",
        "ta_cle_api_gemini",
        "ta_cle_api",
        "ta_cle_anthropic",
    }
