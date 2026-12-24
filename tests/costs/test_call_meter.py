"""Le budget tient, même à plusieurs, après une coupure ou avec un journal abîmé."""

from __future__ import annotations

import json
import subprocess
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

import pytest

from src.domains.costs import (
    CallMeter,
    CallRequest,
    CostLimits,
    CostRefusedError,
    TokenUsage,
    summarize,
)
from src.storage.usage_repository import UsageRepository

PRICES = {"paid": {"input": 1.0, "output": 1.0}, "free": {"input": 0, "output": 0}}
CALL = CallRequest("gemini", "paid", "pdf_deep", 500_000, 500_000)  # 1 $ au plus
FREE = CallRequest("gemini", "free", "pdf_deep", 500, 500)
NOW = datetime(2026, 12, 24, 12, tzinfo=UTC)
Build = Callable[..., CallMeter]


@pytest.fixture
def build(tmp_path: Path) -> Build:
    def meter(
        limits: CostLimits, now: datetime = NOW, max_requests: int | None = None
    ) -> CallMeter:
        ledger = UsageRepository(tmp_path / "usage.jsonl")
        return CallMeter(ledger, PRICES, limits, lambda: now, max_requests=max_requests)

    return meter


def spend(meter: CallMeter, call: CallRequest = CALL, usage: TokenUsage | None = None) -> None:
    with meter.attempt(call) as opened:
        if usage:
            opened.used(usage)


def test_the_unused_part_of_a_reservation_is_given_back(build: Build) -> None:
    meter = build(CostLimits(1.5))
    spend(meter, usage=TokenUsage(100_000, 100_000))
    spend(meter, usage=TokenUsage(100_000, 100_000))
    spend(meter)
    with pytest.raises(CostRefusedError, match="budget mensuel"):
        spend(meter)


def test_a_crash_after_the_reservation_stays_counted(build: Build) -> None:
    first = build(CostLimits(1.5))
    first.attempt(CALL).__enter__()  # le processus s'arrête ici
    with pytest.raises(CostRefusedError):
        spend(build(CostLimits(1.5)))


def test_a_new_month_opens_a_new_budget_and_a_restart_does_not(build: Build) -> None:
    spend(build(CostLimits(1.0)))
    with pytest.raises(CostRefusedError):
        spend(build(CostLimits(1.0)))
    spend(build(CostLimits(1.0), now=datetime(2027, 1, 1, tzinfo=UTC)))


def test_daily_requests_and_tokens_are_limited_even_when_free(build: Build) -> None:
    meter = build(CostLimits(max_requests_per_day=2))
    spend(meter, FREE)
    spend(meter, FREE)
    with pytest.raises(CostRefusedError, match="requêtes"):
        spend(meter, FREE)
    with pytest.raises(CostRefusedError, match="jetons"):
        spend(build(CostLimits(max_tokens_per_day=2500)), FREE)


def test_a_document_limit_counts_real_requests(build: Build) -> None:
    meter = build(CostLimits(), max_requests=2)
    spend(meter, FREE)
    spend(meter, FREE)
    with pytest.raises(CostRefusedError, match="limite de 2"):
        spend(meter, FREE)
    assert meter.requests == 2


def test_a_document_knows_what_it_cost_in_all(build: Build) -> None:
    document = build(CostLimits(5.0))
    spend(document, usage=TokenUsage(100_000, 0))
    spend(document.limited(1), usage=TokenUsage(200_000, 0))
    assert document.spent_usd == pytest.approx(0.3)


def test_a_damaged_log_blocks_paid_calls_only(build: Build, tmp_path: Path) -> None:
    (tmp_path / "usage.jsonl").write_text("abîmé\n", encoding="utf-8")
    with pytest.raises(CostRefusedError, match="journal"):
        spend(build(CostLimits(10.0)))
    spend(build(CostLimits()), FREE)


def test_an_old_line_without_amount_takes_the_declared_price(build: Build, tmp_path: Path) -> None:
    line = {"timestamp": NOW.isoformat(), "model": "paid", "input_tokens": 900_000}
    log = tmp_path / "usage.jsonl"
    log.write_text(json.dumps(line) + "\n", encoding="utf-8")
    with pytest.raises(CostRefusedError, match="insuffisant"):
        spend(build(CostLimits(1.5)))
    log.write_text(json.dumps({**line, "model": "inconnu"}) + "\n", encoding="utf-8")
    with pytest.raises(CostRefusedError, match="incertain"):
        spend(build(CostLimits(1.5)))


def test_the_remaining_budget_covers_the_current_month_only(build: Build, tmp_path: Path) -> None:
    spend(build(CostLimits(5.0), now=datetime(2026, 11, 30, tzinfo=UTC)))
    spend(build(CostLimits(5.0)), usage=TokenUsage(500_000, 0))
    summary = summarize(UsageRepository(tmp_path / "usage.jsonl").records(), 5.0, "2026-12")
    assert summary.estimated_cost_usd == 1.5
    assert summary.budget_remaining_usd == 4.5


COMPETITOR = """
import sys
from datetime import UTC, datetime
from pathlib import Path
from src.domains.costs import CallMeter, CallRequest, CostLimits, CostRefusedError
from src.storage.usage_repository import UsageRepository
prices = {"paid": {"input": 1.0, "output": 1.0}}
clock = lambda: datetime(2026, 12, 24, tzinfo=UTC)
meter = CallMeter(UsageRepository(Path(sys.argv[1])), prices, CostLimits(5.0), clock)
for _ in range(4):
    try:
        with meter.attempt(CallRequest("gemini", "paid", "pdf", 500_000, 500_000)):
            pass
    except CostRefusedError:
        pass
print(meter.requests)
"""


def test_processes_in_parallel_never_exceed_the_budget(tmp_path: Path) -> None:
    log = tmp_path / "usage.jsonl"
    command = [sys.executable, "-c", COMPETITOR, str(log)]
    running = [subprocess.Popen(command, stdout=subprocess.PIPE, text=True) for _ in range(6)]
    sent = sum(int(process.communicate(timeout=60)[0]) for process in running)
    assert sent == len(UsageRepository(log).records()) == 5
