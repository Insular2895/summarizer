"""Assemble le compteur d'appels à partir de la configuration."""

from __future__ import annotations

import math
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlsplit

from src.config.paths import project_path
from src.config.settings import load_settings
from src.domains.costs import CallMeter, CostLimits, UsageSummary, summarize
from src.storage.usage_repository import UsageRepository

LOOPBACK = {"localhost", "127.0.0.1", "::1"}


def usage_settings() -> dict[str, Any]:
    settings = load_settings().get("usage", {})
    return settings if isinstance(settings, dict) else {}


def usage_repository() -> UsageRepository:
    path = usage_settings().get("log_path", "cache/jobs/gemini_usage.jsonl")
    return UsageRepository(project_path(str(path)))


def create_meter(max_requests: int | None = None) -> CallMeter:
    settings = usage_settings()
    prices = settings.get("model_prices_per_1m")
    return CallMeter(
        usage_repository(),
        prices if isinstance(prices, dict) else {},
        _limits(settings),
        lambda: datetime.now(UTC),
        max_requests=max_requests,
    )


def usage_summary() -> UsageSummary:
    budget = _limits(usage_settings()).monthly_budget_usd
    month = datetime.now(UTC).isoformat()[:7]
    return summarize(usage_repository().records(), budget, month)


def is_local(url: str) -> bool:
    """Un modèle servi par cette machine ne facture rien."""
    return urlsplit(url).hostname in LOOPBACK


def _limits(settings: dict[str, Any]) -> CostLimits:
    budget = _number(settings, "monthly_budget_usd")
    requests = _number(settings, "max_requests_per_day")
    tokens = _number(settings, "max_tokens_per_day")
    return CostLimits(
        monthly_budget_usd=budget,
        max_requests_per_day=None if requests is None else int(requests),
        max_tokens_per_day=None if tokens is None else int(tokens),
    )


def _number(settings: dict[str, Any], key: str) -> float | None:
    """Vide = pas de limite. Une valeur illisible est une erreur, jamais une absence de limite."""
    value = settings.get(key)
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError) as error:
        raise ValueError(f"usage.{key} doit être un nombre dans config/settings.yaml") from error
    if not math.isfinite(number) or number < 0:
        raise ValueError(f"usage.{key} doit être positif et fini dans config/settings.yaml")
    return number
