"""Ce que le moteur attend d'une IA : contrat, choix du modèle, découpage."""

from src.domains.models.model_contract import (
    LLMClient,
    LLMError,
    LLMInvalidJsonError,
    LLMQuotaError,
    ModelConfig,
)
from src.domains.models.quota_rules import is_quota_exhaustion
from src.domains.models.routing_rules import ModelRouter
from src.domains.models.token_rules import count_tokens, split_markdown_by_tokens

__all__ = [
    "LLMClient",
    "LLMError",
    "LLMInvalidJsonError",
    "LLMQuotaError",
    "ModelConfig",
    "ModelRouter",
    "count_tokens",
    "is_quota_exhaustion",
    "split_markdown_by_tokens",
]
