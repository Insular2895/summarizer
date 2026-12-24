"""Le moteur réel relié comme dans `src/composition.py`, pour que les tests restent courts."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

from src import composition
from src.config.settings import load_models
from src.domains import evidence
from src.domains.models import ModelRouter
from src.domains.summaries import SummaryTools
from src.storage.evidence_repository import EvidenceRepository
from src.storage.output_repository import write_text

TOOLS = composition.evidence_tools()
Report = dict[str, Any]


def evidence_pipeline(reviewer: Any = None, **options: Any) -> evidence.EvidenceService:
    return composition.evidence_service(evidence.EvidenceOptions(**options), reviewer)


def fingerprint(pdf: Path) -> evidence.DocumentManifest:
    return TOOLS.store.fingerprint(pdf)


def build_packet(*args: Any, **options: Any) -> Path:
    return evidence.build_evidence_packet(TOOLS, *args, **options)


def inspect_element(*args: Any, **options: Any) -> Path:
    return evidence.inspect_pdf_element(TOOLS, *args, **options)


def apply_review(*args: Any, **options: Any) -> tuple[Path, Path]:
    return evidence.apply_human_review(TOOLS.store, *args, **options)


def codex_fallback(*args: Any, **options: Any) -> Path:
    return evidence.record_codex_visual_fallback(TOOLS.store, *args, **options)


def visual_reviewer(client: Any, model: Any, prompt_path: Path) -> evidence.VisualReviewer:
    prompt = prompt_path.read_text(encoding="utf-8")
    return evidence.VisualReviewer(client, model, prompt, TOOLS.store)


def score_against(sidecar: Report, annotations: Path) -> Report:
    return evidence.evaluate_sidecar(sidecar, EvidenceRepository(annotations).annotations())


def summary_tools(client: Any, prompt: str, router: Any = None) -> SummaryTools:
    factory: Callable[[], Any] = lambda: client  # noqa: E731
    return SummaryTools(factory, router or ModelRouter(load_models()), prompt, write_text)
