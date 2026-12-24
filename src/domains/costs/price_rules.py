"""Prix et montant maximal. Aucun prix n'est supposé : un prix absent reste inconnu."""

from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

from src.domains.costs.cost_contract import CallRequest, Price, TokenUsage


def price_from(prices: object, model: str) -> Price | None:
    raw = prices.get(model) if isinstance(prices, Mapping) else None
    if not isinstance(raw, Mapping):
        return None
    values = [_amount(raw.get(key)) for key in ("input", "output")]
    if values[0] is None or values[1] is None:
        return None
    return Price(values[0], values[1])


def cost_usd(price: Price, usage: TokenUsage) -> float:
    total = usage.input_tokens * price.input_per_1m + usage.output_tokens * price.output_per_1m
    return round(total / 1_000_000, 8)


def maximum_cost_usd(price: Price, request: CallRequest) -> float:
    return cost_usd(price, TokenUsage(request.max_input_tokens, request.max_output_tokens))


def text_tokens_at_most(text: str) -> int:
    """Un jeton contient au moins un octet : cette borne ne peut pas être dépassée."""
    return len(text.encode("utf-8"))


def _amount(value: Any) -> float | None:
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return None
    return amount if math.isfinite(amount) and amount >= 0 else None
