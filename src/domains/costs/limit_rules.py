"""Dire non avant de dépenser."""

from __future__ import annotations

from src.domains.costs.cost_contract import CallRecord, CallRequest, CostLimits, CostRefusedError


def require_affordable(price_is_free: bool, limits: CostLimits) -> None:
    if not price_is_free and limits.monthly_budget_usd is None:
        raise CostRefusedError(
            "Appel IA non envoyé : aucun budget mensuel. "
            "Renseigner usage.monthly_budget_usd dans config/settings.yaml."
        )


def unknown_price(model: str) -> CostRefusedError:
    return CostRefusedError(
        f"Appel IA non envoyé : prix inconnu pour {model}. Renseigner "
        "usage.model_prices_per_1m dans config/settings.yaml (0 et 0 si l'offre est gratuite)."
    )


def refuse_over_limit(
    records: list[CallRecord], request: CallRequest, cost: float, limits: CostLimits, now: str
) -> None:
    """`now` est une date ISO en UTC : les dix premiers signes sont le jour, sept le mois."""
    month = [record for record in records if record.timestamp[:7] == now[:7]]
    today = [record for record in month if record.timestamp[:10] == now[:10]]
    _refuse_budget(month, cost, limits.monthly_budget_usd)
    if limits.max_requests_per_day is not None and len(today) >= limits.max_requests_per_day:
        raise CostRefusedError(
            f"Appel IA non envoyé : limite de {limits.max_requests_per_day} requêtes "
            "par jour atteinte."
        )
    needed = request.max_input_tokens + request.max_output_tokens
    used = sum(record.input_tokens + record.output_tokens for record in today)
    if limits.max_tokens_per_day is not None and used + needed > limits.max_tokens_per_day:
        raise CostRefusedError(
            f"Appel IA non envoyé : limite de {limits.max_tokens_per_day} jetons "
            f"par jour ({used} utilisés, {needed} au plus pour cet appel)."
        )


def _refuse_budget(month: list[CallRecord], cost: float, budget: float | None) -> None:
    if budget is None or cost == 0:
        return
    if any(record.estimated_cost_usd is None for record in month):
        raise CostRefusedError(
            "Appel IA non envoyé : le journal contient ce mois-ci des appels sans prix connu, "
            "le budget restant est donc incertain. Renseigner leur prix."
        )
    spent = sum(record.estimated_cost_usd or 0 for record in month)
    if spent + cost > budget:
        raise CostRefusedError(
            f"Appel IA non envoyé : budget mensuel de {budget:.2f} $ insuffisant "
            f"({spent:.4f} $ engagés, {cost:.4f} $ au plus pour cet appel)."
        )
