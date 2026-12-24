"""Dans quel ordre essayer les moteurs de lecture."""

from __future__ import annotations

from dataclasses import dataclass

from src.domains.documents.complexity_rules import PdfComplexity


@dataclass(frozen=True)
class PdfEnginePlan:
    preferred_engine: str
    fallback_order: list[str]
    complexity: PdfComplexity
    available_engines: dict[str, bool]


def choose_engine_order(
    complexity: PdfComplexity,
    available_engines: dict[str, bool] | None = None,
) -> list[str]:
    available = available_engines or {
        "ocrmypdf": True,
        "mineru": True,
        "marker": True,
        "text": True,
    }
    if complexity.scanned_likely:
        preferred = ["ocrmypdf", "mineru", "marker", "text"]
    elif complexity.complexity == "high":
        preferred = ["mineru", "ocrmypdf", "marker", "text"]
    elif complexity.complexity == "medium":
        preferred = ["mineru", "text", "ocrmypdf", "marker"]
    else:
        preferred = ["text", "mineru", "ocrmypdf", "marker"]

    order = [engine for engine in preferred if available.get(engine, False)]
    return order or ["text"]
