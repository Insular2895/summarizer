"""Le total lisible par `usage` et par le menu."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass

from src.domains.costs.cost_contract import CallRecord


@dataclass(frozen=True)
class UsageSummary:
    request_count: int
    successful_requests: int
    failed_requests: int
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: float | None
    budget_usd: float | None
    budget_remaining_usd: float | None
    by_model: dict[str, dict[str, int | float | None]]


def summarize(records: list[CallRecord], budget: float | None, month: str) -> UsageSummary:
    """`month` (AAAA-MM) borne le budget restant ; les totaux couvrent tout le journal."""
    statuses = Counter(record.status for record in records)
    return UsageSummary(
        request_count=len(records),
        successful_requests=statuses["success"],
        failed_requests=statuses["failed"],
        input_tokens=sum(record.input_tokens for record in records),
        output_tokens=sum(record.output_tokens for record in records),
        estimated_cost_usd=_total(records),
        budget_usd=budget,
        budget_remaining_usd=_remaining(records, budget, month),
        by_model={
            model: _line([record for record in records if record.model == model])
            for model in dict.fromkeys(record.model for record in records)
        },
    )


def _remaining(records: list[CallRecord], budget: float | None, month: str) -> float | None:
    if budget is None:
        return None
    spent = _total([record for record in records if record.timestamp[:7] == month])
    return round(budget - (spent or 0), 8)


def _line(records: list[CallRecord]) -> dict[str, int | float | None]:
    return {
        "requests": len(records),
        "input_tokens": sum(record.input_tokens for record in records),
        "output_tokens": sum(record.output_tokens for record in records),
        "estimated_cost_usd": _total(records),
    }


def _total(records: list[CallRecord]) -> float | None:
    known = [r.estimated_cost_usd for r in records if r.estimated_cost_usd is not None]
    return sum(known) if known else None
