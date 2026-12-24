from src.domains.models.model_contract import ModelConfig
from src.providers.factory import create_llm_client
from src.providers.model_override import effective_model_config


def test_provider_specific_model_override(monkeypatch) -> None:
    config = ModelConfig("pdf_deep", "gemini-default", 1000, 500, 0.2)
    monkeypatch.setenv("LLM_MODEL_PDF_DEEP", "custom-model")

    resolved = effective_model_config(config)

    assert resolved.model == "custom-model"
    assert resolved.max_input_tokens == 1000


def test_factory_selects_openai_compatible_provider(monkeypatch) -> None:
    sentinel = object()
    monkeypatch.setenv("LLM_PROVIDER", "openai_compatible")
    monkeypatch.setattr("src.providers.factory.OpenAICompatibleClient", lambda **_: sentinel)

    assert create_llm_client() is sentinel


def test_factory_selects_anthropic_provider(monkeypatch) -> None:
    sentinel = object()
    monkeypatch.setenv("LLM_PROVIDER", "anthropic")
    monkeypatch.setattr("src.providers.factory.AnthropicClient", lambda **_: sentinel)

    assert create_llm_client() is sentinel


def test_auto_ignores_empty_keys_and_selects_configured_provider(monkeypatch) -> None:
    sentinel = object()
    monkeypatch.setenv("LLM_PROVIDER", "auto")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("MISTRAL_API_KEY", "mistral-test-key")
    monkeypatch.setattr("src.providers.factory.OpenAICompatibleClient", lambda **_: sentinel)

    assert create_llm_client() is sentinel
