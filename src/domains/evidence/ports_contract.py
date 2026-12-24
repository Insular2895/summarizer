"""Ce que les preuves demandent au reste du programme. `src/composition.py` le fournit."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from types import TracebackType
from typing import Any, Protocol, Self

from src.domains.evidence.evaluation.golden_rules import GoldenAnnotation
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    DocumentManifest,
    PageLayout,
)


class OpenPdf(Protocol):
    @property
    def page_count(self) -> int: ...

    def __enter__(self) -> Self: ...

    def __exit__(
        self,
        kind: type[BaseException] | None,
        error: BaseException | None,
        trace: TracebackType | None,
    ) -> None: ...

    def layout(self, page_index: int) -> PageLayout: ...

    def native_text(self, page_index: int) -> str: ...

    def render(
        self, page_index: int, output_path: Path, dpi: int = 300, bbox: BoundingBox | None = None
    ) -> Path: ...


class EvidenceStore(Protocol):
    def fingerprint(self, pdf_path: Path) -> DocumentManifest: ...

    def assert_unchanged(self, manifest: DocumentManifest, pdf_path: Path) -> None: ...

    def annotations(self) -> list[GoldenAnnotation]: ...

    def sha256(self, path: Path) -> str: ...

    def read_json(self, path: Path) -> dict[str, Any]: ...

    def write_json(self, path: Path, value: Any) -> Path: ...

    def write_text(self, path: Path, text: str) -> Path: ...

    def copy(self, source: Path, target: Path) -> Path: ...

    def exists(self, path: Path) -> bool: ...


class Reviewer(Protocol):
    def review(self, element: DetectedElement, packet: Path) -> dict[str, Any]: ...


@dataclass(frozen=True)
class OcrRequest:
    page_index: int
    dpi: int
    language: str


@dataclass(frozen=True)
class EvidenceTools:
    open_pdf: Callable[[Path], OpenPdf]
    read_by_ocr: Callable[[OpenPdf, OcrRequest], PageLayout]
    red_ratio: Callable[[Path], float]
    store: EvidenceStore
