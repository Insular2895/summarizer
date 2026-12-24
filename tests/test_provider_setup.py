"""Choix du fournisseur, limites lues dans la configuration, lecture des réponses."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from src.domains.costs import CallRequest, CostRefusedError
from src.domains.models import (
    LLMError,
    LLMInvalidJsonError,
    ModelConfig,
    ModelRouter,
    split_markdown_by_tokens,
)
from src.domains.summaries import PdfSummarizer
from src.providers import factory, metering
from src.providers.anthropic_adapter import _extract_anthropic_text
from src.providers.json_answer import parse_json_object
from src.providers.openai_adapter import _extract_openai_text
from src.providers.rate_limiter import RateLimiter
from src.storage.export_repository import export_graphipy_ready
from tests.costs.test_providers_are_metered import MODEL, gemini
from tests.engine import summary_tools

KEYS = ("GEMINI", "ANTHROPIC", "MISTRAL", "OPENROUTER", "OPENAI", "LLM")


@pytest.mark.parametrize(
    ("key", "provider"),
    [
        ("GEMINI_API_KEY", "gemini"),
        ("ANTHROPIC_API_KEY", "anthropic"),
        ("MISTRAL_API_KEY", "mistral"),
        ("OPENROUTER_API_KEY", "openrouter"),
        ("OPENAI_API_KEY", "openai_compatible"),
        ("LLM_API_KEY", "openai_compatible"),
        ("AUCUNE", "gemini"),
    ],
)
def test_the_first_configured_provider_is_used(
    monkeypatch: pytest.MonkeyPatch, key: str, provider: str
) -> None:
    for name in KEYS:
        monkeypatch.setenv(f"{name}_API_KEY", "ta_cle_api")
    monkeypatch.setenv(key, "cle-de-test")
    assert factory._detect_provider() == provider


def test_an_unknown_provider_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "inconnu")
    with pytest.raises(LLMError, match="Unknown LLM_PROVIDER"):
        factory.create_llm_client()


def _settings(monkeypatch: pytest.MonkeyPatch, tmp_path: Path, **usage: Any) -> None:
    usage.setdefault("log_path", str(tmp_path / "journal.jsonl"))
    monkeypatch.setattr(metering, "load_settings", lambda: {"usage": usage})


def test_limits_and_prices_come_from_the_settings(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    prices = {"m": {"input": 1, "output": 1}}
    _settings(
        monkeypatch, tmp_path, monthly_budget_usd="2", max_requests_per_day=1,
        max_tokens_per_day="", model_prices_per_1m=prices,
    )  # fmt: skip
    call = CallRequest("gemini", "m", "essai", 10, 10)
    with metering.create_meter().attempt(call):
        pass
    summary = metering.usage_summary()
    assert (summary.request_count, summary.budget_usd) == (1, 2)
    with pytest.raises(CostRefusedError), metering.create_meter().attempt(call):
        pass


@pytest.mark.parametrize("value", ["beaucoup", -1, "nan"])
def test_an_unreadable_limit_is_an_error_not_an_absence_of_limit(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, value: Any
) -> None:
    _settings(monkeypatch, tmp_path, monthly_budget_usd=value)
    with pytest.raises(ValueError, match="monthly_budget_usd"):
        metering.create_meter()


def test_a_local_model_is_recognised_by_its_address_only() -> None:
    assert metering.is_local("http://localhost:11434/v1")
    assert not metering.is_local("https://localhost.example.com/v1")


def test_json_answers_are_read_with_or_without_a_code_block() -> None:
    assert parse_json_object('```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json_object('```\n{"a": 1}\n```') == {"a": 1}
    for text in ("[1]", "bonjour"):
        with pytest.raises(ValueError):
            parse_json_object(text)


def test_empty_or_shapeless_answers_are_refused() -> None:
    for answer in ({}, {"content": []}):
        with pytest.raises(LLMError):
            _extract_anthropic_text(answer)
    parts = {"choices": [{"message": {"content": [{"text": "a"}, "bruit", {"text": "b"}]}}]}
    assert _extract_openai_text(parts) == "ab"
    for shapeless in ({}, {"choices": [{"message": {"content": ""}}]}):
        with pytest.raises(LLMError):
            _extract_openai_text(shapeless)


def test_gemini_checks_images_before_sending(tmp_path: Path) -> None:
    client, models, _ledger = gemini(tmp_path, '{"ok": true}', "pas du JSON")
    image = tmp_path / "page.png"
    image.write_bytes(b"image")
    assert client.generate_multimodal_json("p", "c", [image], MODEL) == {"ok": True}
    with pytest.raises(LLMInvalidJsonError):
        client.generate_multimodal_json("p", "c", [image], MODEL)
    for wrong in ([], [tmp_path / "page.jpg"]):
        with pytest.raises(LLMError):
            client.generate_multimodal_json("p", "c", wrong, MODEL)
    assert models.received == 2


def test_requests_can_be_spaced(monkeypatch: pytest.MonkeyPatch) -> None:
    waited: list[float] = []
    monkeypatch.setattr("src.providers.rate_limiter.time.sleep", waited.append)
    limiter = RateLimiter(min_interval_seconds=60)
    limiter._last_call = 10**9
    limiter.wait()
    assert waited


def test_the_export_drops_the_model_name(tmp_path: Path) -> None:
    source = tmp_path / "source.md"
    source.write_text("---\nmodel_used: x\ntitle: y\n---\n", encoding="utf-8")
    exported = export_graphipy_ready(source, "copie", tmp_path / "sortie")
    assert exported.read_text(encoding="utf-8") == "---\ntitle: y\n---\n"


def _no_dictionary(_name: str) -> None:
    raise OSError("hors ligne")


class PartsClient:
    def __init__(self) -> None:
        self.contents: list[str] = []

    def generate(self, _prompt: str, content: str, _model: ModelConfig) -> str:
        self.contents.append(content)
        return f"synthèse {len(self.contents)}"


def test_a_long_document_is_read_by_parts_then_merged(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Quatre signes par jeton : sans dépendre du dictionnaire que tiktoken télécharge.
    monkeypatch.setattr("tiktoken.get_encoding", _no_dictionary)
    models = {name: ModelConfig(name, name, 30, 10, 0) for name in ("pdf_deep", "pdf_chunk")}
    models["pdf_final_synthesis"] = ModelConfig("pdf_final_synthesis", "final", 30, 10, 0)
    client = PartsClient()
    summarizer = PdfSummarizer(summary_tools(client, "Prompt.", ModelRouter(models)))
    markdown = "\n".join(f"# Titre {i}\n\n" + "mot " * 25 for i in range(3))
    output, used = summarizer.summarize("Livre", "livre.pdf", markdown, tmp_path / "livre.md")
    assert used == "pdf_chunk + final"
    assert "PARTIE 1/3" in client.contents[0]
    assert "synthèse 1\n\n---\n\nsynthèse 2" in client.contents[-1]
    assert "synthèse 4" in output.read_text(encoding="utf-8")


def test_a_section_longer_than_the_limit_is_cut_between_paragraphs(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("tiktoken.get_encoding", _no_dictionary)
    text = "# Long\n\n" + "\n\n".join(f"Paragraphe {i} " + "mot " * 20 for i in range(6))
    parts = split_markdown_by_tokens(text, 50)
    assert len(parts) > 2
    assert "\n\n".join(part.text for part in parts).split() == text.split()
