"""Un modèle choisi dans .env, sans modifier le YAML."""

from __future__ import annotations

from src.domains.models.model_contract import ModelConfig


def effective_model_config(model_config: ModelConfig) -> ModelConfig:
    """Allow a provider-specific model without editing the tracked YAML file."""
    import os

    override = os.getenv(f"LLM_MODEL_{model_config.name.upper()}")
    if not override:
        return model_config
    return ModelConfig(
        name=model_config.name,
        model=override,
        max_input_tokens=model_config.max_input_tokens,
        max_output_tokens=model_config.max_output_tokens,
        temperature=model_config.temperature,
    )
