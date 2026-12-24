"""Chaque requête réelle des trois fournisseurs est réservée, comptée et rapprochée."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from src.domains.costs import CallMeter, CostLimits, CostRefusedError
from src.domains.models.model_contract import (
    LLMError,
    LLMInvalidJsonError,
    LLMQuotaError,
    ModelConfig,
)
from src.providers import http_transport
from src.providers.anthropic_adapter import AnthropicClient
from src.providers.gemini_adapter import GeminiClient
from src.providers.openai_adapter import OpenAICompatibleClient
from src.storage.usage_repository import UsageRepository
from tests.costs.provider import ANTHROPIC, OPENAI, ScriptedProvider

MODEL = ModelConfig("pdf_deep", "paid-model", 1000, 50, 0.1)
PRICES = {"paid-model": {"input": 1.0, "output": 2.0}}
REAL_COST = (100 * 1.0 + 20 * 2.0) / 1_000_000
Start = Callable[..., tuple[Any, ScriptedProvider, UsageRepository]]


@pytest.fixture
def start(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Start]:
    opened: list[ScriptedProvider] = []
    # Le fournisseur est sur cette machine, mais on teste ici la facturation d'un service distant.
    monkeypatch.setattr(http_transport, "is_local", lambda _url: False)
    monkeypatch.setattr("time.sleep", lambda _seconds: None)
    monkeypatch.setenv("LLM_API_KEY", "local-test")

    def build(client: type, *answers: Any, budget: float | None = 1.0, prices: Any = PRICES) -> Any:
        provider = ScriptedProvider(*answers)
        opened.append(provider)
        monkeypatch.setenv("LLM_BASE_URL", provider.url)
        ledger = UsageRepository(tmp_path / "usage.jsonl")
        meter = CallMeter(ledger, prices, CostLimits(budget), lambda: datetime.now(UTC))
        built = client(meter=meter)
        built.timeout = 1
        return built, provider, ledger

    yield build
    for provider in opened:
        provider.close()


@pytest.mark.parametrize(
    ("client", "answer"), [(OpenAICompatibleClient, OPENAI), (AnthropicClient, ANTHROPIC)]
)
def test_announced_consumption_replaces_the_reservation(
    start: Start, client: type, answer: Any
) -> None:
    built, provider, ledger = start(client, answer)
    built.generate("Résume", "texte", MODEL)
    record = ledger.records()[0]
    assert provider.received == 1
    assert (record.status, record.input_tokens, record.output_tokens) == ("success", 100, 20)
    assert record.estimated_cost_usd == pytest.approx(REAL_COST)


def test_every_repeat_is_a_request(start: Start) -> None:
    built, provider, ledger = start(OpenAICompatibleClient, 429, 500, OPENAI)
    built.generate("Résume", "texte", MODEL)
    assert provider.received == len(ledger.records()) == built.meter.requests == 3
    costs = [record.estimated_cost_usd or 0 for record in ledger.records()]
    assert costs[0] == 0, "un refus 429 n'est pas facturé"
    assert costs[1] > costs[2], "une panne serveur garde le montant maximal"


def test_exhausted_quota_costs_nothing(start: Start) -> None:
    built, provider, ledger = start(OpenAICompatibleClient, 429)
    with pytest.raises(LLMQuotaError):
        built.generate("Résume", "texte", MODEL)
    assert provider.received == len(ledger.records()) == 3
    assert sum(record.estimated_cost_usd or 0 for record in ledger.records()) == 0


@pytest.mark.parametrize("client", [OpenAICompatibleClient, AnthropicClient])
def test_timeout_keeps_the_maximum_cost(start: Start, client: type) -> None:
    built, provider, ledger = start(client, "slow")
    with pytest.raises(LLMError):
        built.generate("Résume", "texte", MODEL)
    assert provider.received == len(ledger.records())
    assert all(record.output_tokens == 50 for record in ledger.records())
    assert all((record.estimated_cost_usd or 0) > REAL_COST / 2 for record in ledger.records())


def test_unreadable_answer_is_still_paid(start: Start) -> None:
    answer = {**OPENAI, "choices": [{"message": {"content": "pas du JSON"}}]}
    built, _provider, ledger = start(OpenAICompatibleClient, answer)
    with pytest.raises(LLMInvalidJsonError):
        built.generate_multimodal_json("Vérifie", "tableau", [], MODEL)
    assert ledger.records()[0].estimated_cost_usd == pytest.approx(REAL_COST)


@pytest.mark.parametrize("client", [OpenAICompatibleClient, AnthropicClient])
def test_nothing_is_sent_without_price_or_budget(start: Start, client: type) -> None:
    for refused in ({"prices": {}}, {"budget": None}, {"budget": 0.00001}):
        built, provider, ledger = start(client, OPENAI, **refused)
        with pytest.raises(CostRefusedError):
            built.generate("Résume", "texte", MODEL)
        assert provider.received == 0
        assert ledger.records() == []


def test_a_provider_model_override_is_sent_and_priced(
    start: Start, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("LLM_MODEL_PDF_DEEP", "claude-choisi")
    prices = {"claude-choisi": {"input": 0, "output": 0}}
    built, provider, ledger = start(AnthropicClient, ANTHROPIC, prices=prices)
    built.generate("Résume", "texte", MODEL)
    assert provider.payloads[0]["model"] == ledger.records()[0].model == "claude-choisi"


def test_anthropic_quota_is_recognised(start: Start) -> None:
    built, _provider, _ledger = start(AnthropicClient, 429)
    with pytest.raises(LLMQuotaError):
        built.generate("Résume", "texte", MODEL)


class GeminiModels:
    def __init__(self, *answers: Any) -> None:
        self.answers, self.received = list(answers), 0

    def generate_content(self, **_request: Any) -> Any:
        answer = self.answers[min(self.received, len(self.answers) - 1)]
        self.received += 1
        if isinstance(answer, Exception):
            raise answer
        usage = SimpleNamespace(
            prompt_token_count=100, candidates_token_count=15, thoughts_token_count=5
        )
        return SimpleNamespace(text=answer, usage_metadata=usage)


class RefusedByGemini(RuntimeError):
    code = 429


def gemini(tmp_path: Path, *answers: Any, prices: Any = PRICES) -> tuple[Any, Any, UsageRepository]:
    ledger = UsageRepository(tmp_path / "gemini.jsonl")
    meter = CallMeter(ledger, prices, CostLimits(1.0), lambda: datetime.now(UTC))
    client = GeminiClient(api_key="local-test", meter=meter)
    models = GeminiModels(*answers)
    client._client = SimpleNamespace(models=models)  # type: ignore[assignment]
    return client, models, ledger


def test_gemini_counts_repeats_and_reasoning(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("time.sleep", lambda _seconds: None)
    client, models, ledger = gemini(tmp_path, TimeoutError("délai"), "", "réponse")
    assert client.generate("Résume", "texte", MODEL) == "réponse"
    assert models.received == len(ledger.records()) == 3
    assert ledger.records()[2].output_tokens == 20
    assert ledger.records()[2].estimated_cost_usd == pytest.approx(REAL_COST)


def test_gemini_stops_on_quota_and_on_refused_cost(tmp_path: Path) -> None:
    client, models, ledger = gemini(tmp_path / "a", RefusedByGemini("RESOURCE_EXHAUSTED"))
    with pytest.raises(LLMQuotaError):
        client.generate("Résume", "texte", MODEL)
    assert models.received == 1
    assert ledger.records()[0].estimated_cost_usd == 0
    client, models, ledger = gemini(tmp_path / "b", "réponse", prices={})
    with pytest.raises(CostRefusedError):
        client.generate("Résume", "texte", MODEL)
    assert models.received == 0


@pytest.mark.parametrize(
    ("client", "answer"), [(OpenAICompatibleClient, OPENAI), (AnthropicClient, ANTHROPIC)]
)
def test_images_are_sent_with_the_question(
    start: Start, tmp_path: Path, client: type, answer: Any
) -> None:
    image = tmp_path / "page.png"
    image.write_bytes(b"image")
    built, provider, ledger = start(client, answer)
    assert built.generate_multimodal_json("Vérifie", "tableau", [image], MODEL) == {"ok": True}
    assert len(provider.payloads[0]["messages"][0]["content"]) == 2
    assert len(ledger.records()) == 1


@pytest.mark.parametrize(("code", "reason"), [(401, "authentication"), (400, "request failed")])
def test_a_refused_request_is_not_repeated(start: Start, code: int, reason: str) -> None:
    built, provider, _ledger = start(OpenAICompatibleClient, code)
    with pytest.raises(LLMError, match=reason):
        built.generate("Résume", "texte", MODEL)
    assert provider.received == 1


@pytest.mark.parametrize("client", [OpenAICompatibleClient, AnthropicClient])
def test_an_answer_that_is_not_an_object_is_refused(start: Start, client: type) -> None:
    built, _provider, _ledger = start(client, "[1]")
    with pytest.raises(LLMError, match="invalid response"):
        built.generate("Résume", "texte", MODEL)
