"""Ce que les synthèses demandent au reste du programme."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from src.domains.models import LLMClient, ModelRouter

# Ouvrir le client au dernier moment : sans clé, le travail local est déjà fait et reste valable.
ClientFactory = Callable[[], LLMClient]
WriteText = Callable[[Path, str], Path]


@dataclass(frozen=True)
class SummaryTools:
    client: ClientFactory
    router: ModelRouter
    prompt: str
    write_text: WriteText
