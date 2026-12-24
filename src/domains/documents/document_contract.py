"""La demande, ses fichiers, et ce que ce domaine demande au reste du programme."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from src.domains.documents.engine_rules import PdfEnginePlan
from src.domains.evidence import TechnicalReviewResult
from src.domains.summaries import PdfSummarizer

Progress = Callable[[str], None]


@dataclass(frozen=True)
class DocumentRequest:
    file_path: Path
    engine: str = "auto"
    mode: str = "deep"
    instruction: str | None = None
    export_graphipy: bool = False
    delete_cache: bool = False
    overwrite: bool = False
    dry_run: bool = False
    max_pages: int | None = None
    ocr_language: str = "eng"
    technical_evidence: bool = True
    visual_review: bool = True


@dataclass(frozen=True)
class DocumentFiles:
    """Tout ce qu'un document produit, à côté de sa synthèse."""

    slug: str
    summary: Path

    def beside(self, suffix: str) -> Path:
        return self.summary.with_name(f"{self.slug}{suffix}")

    @property
    def transcription(self) -> Path:
        return self.beside(".transcription.md")

    @property
    def summary_error(self) -> Path:
        return self.beside(".summary-error.json")

    @property
    def produced(self) -> list[Path]:
        suffixes = (".sidecar.json", ".quality.json", ".evidence")
        others = [self.beside(suffix) for suffix in suffixes]
        return [self.summary, self.summary_error, self.transcription, *others]


class ReadEngine(Protocol):
    def __call__(self, request: DocumentRequest) -> Path: ...


class DocumentStore(Protocol):
    def files(self, file_path: Path) -> DocumentFiles: ...

    def exists(self, path: Path) -> bool: ...

    def read_text(self, path: Path) -> str: ...

    def write_text(self, path: Path, text: str) -> Path: ...

    def write_json(self, path: Path, value: Any) -> Path: ...

    def delete(self, path: Path) -> None: ...

    def delete_extraction(self, slug: str) -> None: ...

    def export(self, path: Path, slug: str) -> None: ...


@dataclass(frozen=True)
class DocumentTools:
    store: DocumentStore
    engines: Mapping[str, ReadEngine]
    plan: Callable[[Path], PdfEnginePlan]
    collect_evidence: Callable[[DocumentRequest, Path], TechnicalReviewResult | None]
    summarizer: PdfSummarizer
    progress: Progress
