"""Les mots communs aux fournisseurs, au journal et au budget."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

from src.domains.models.model_contract import LLMError


class CostRefusedError(LLMError):
    """L'appel n'a pas été envoyé : rien n'est dépensé."""


@dataclass(frozen=True)
class Price:
    """Dollars par million de jetons."""

    input_per_1m: float
    output_per_1m: float

    @property
    def free(self) -> bool:
        return self.input_per_1m == 0 and self.output_per_1m == 0


@dataclass(frozen=True)
class CostLimits:
    """Une limite absente ne s'applique pas, sauf le budget : payer exige un budget."""

    monthly_budget_usd: float | None = None
    max_requests_per_day: int | None = None
    max_tokens_per_day: int | None = None


@dataclass(frozen=True)
class CallRequest:
    provider: str
    model: str
    operation: str
    max_input_tokens: int
    max_output_tokens: int


@dataclass(frozen=True)
class TokenUsage:
    input_tokens: int
    output_tokens: int


@dataclass(frozen=True)
class CallRecord:
    """Une requête réelle. Les champs d'origine du journal gardent leur nom."""

    timestamp: str
    model: str
    operation: str
    input_tokens: int
    output_tokens: int
    max_output_tokens: int
    status: str
    estimated_cost_usd: float | None = None
    error: str | None = None
    provider: str = "gemini"
    call_id: str = ""


class UsageLedger(Protocol):
    def reserve(self, record: CallRecord, check: Callable[[list[CallRecord]], None]) -> None:
        """Vérifie puis écrit, sans qu'un autre processus puisse passer entre les deux."""

    def settle(self, record: CallRecord) -> None:
        """Remplace la réservation par la consommation réelle."""
