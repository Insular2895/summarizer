"""Ce que le moteur attend d'une IA, quel que soit le fournisseur."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol


@dataclass(frozen=True)
class ModelConfig:
    name: str
    model: str
    max_input_tokens: int
    max_output_tokens: int
    temperature: float


class LLMError(RuntimeError):
    """Base error shared by every configured AI provider."""


class LLMInvalidJsonError(LLMError):
    """The provider returned a response that is not valid JSON."""


class LLMQuotaError(LLMError):
    """The provider refused the request because of quota or rate limits."""


class LLMClient(Protocol):
    def generate(self, prompt: str, content: str, model_config: ModelConfig) -> str: ...

    def generate_multimodal_json(
        self,
        prompt: str,
        content: str,
        image_paths: list[Path],
        model_config: ModelConfig,
    ) -> dict[str, Any]: ...
