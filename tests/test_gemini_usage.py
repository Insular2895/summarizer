"""Totaux du journal, anciennes lignes comprises."""

import json
from pathlib import Path

from src.domains.costs import Price, TokenUsage, cost_usd, price_from, summarize
from src.storage.usage_repository import UsageRepository


def test_old_lines_are_still_read_and_summarized(tmp_path: Path) -> None:
    line = {
        "timestamp": "2026-12-01T10:00:00+00:00",
        "model": "gemini-test",
        "operation": "video_simple",
        "input_tokens": 1000,
        "output_tokens": 500,
        "max_output_tokens": 8000,
        "status": "success",
        "estimated_cost_usd": 0.0025,
        "error": None,
    }
    log_path = tmp_path / "usage.jsonl"
    log_path.write_text(json.dumps(line) + "\n", encoding="utf-8")

    summary = summarize(UsageRepository(log_path).records(), budget=2.0, month="2026-12")

    assert summary.request_count == 1
    assert summary.successful_requests == 1
    assert summary.failed_requests == 0
    assert summary.input_tokens == 1000
    assert summary.output_tokens == 500
    assert summary.estimated_cost_usd == 0.0025
    assert summary.budget_usd == 2.0
    assert summary.budget_remaining_usd == 1.9975
    assert summary.by_model["gemini-test"]["requests"] == 1


def test_price_is_computed_or_unknown() -> None:
    assert cost_usd(Price(1.0, 3.0), TokenUsage(1000, 500)) == 0.0025
    assert price_from({}, "gemini-test") is None
    assert price_from({"gemini-test": {"input": 1}}, "gemini-test") is None
    assert price_from({"gemini-test": {"input": "nan", "output": 1}}, "gemini-test") is None
    assert price_from({"gemini-test": {"input": -1, "output": 1}}, "gemini-test") is None
