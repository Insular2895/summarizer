"""Le parcours d'un document, avec des moteurs de lecture et une IA simulés."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest

from src.adapters.pdf.pypdf_adapter import analyze_pdf_complexity
from src.domains.documents import (
    DocumentFiles,
    DocumentRequest,
    DocumentService,
    DocumentTools,
    PdfComplexity,
    PdfEnginePlan,
    classify,
    pages_to_sample,
)
from src.domains.models import LLMError
from src.storage.output_repository import DocumentRepository
from tests.characterization.fakes import fixed_pdf

TEXT = "# Titre\n\n" + "Une phrase utile. " * 20
LOW = PdfComplexity(1, 1, 900, 900, 0, 0, 0, False, "low", ["simple"])


class FolderDocuments(DocumentRepository):
    def __init__(self, folder: Path) -> None:
        super().__init__(folder)
        self.folder = folder
        self.events: list[str] = []

    def files(self, file_path: Path) -> DocumentFiles:
        return DocumentFiles(file_path.stem, self.folder / f"{file_path.stem}.md")

    def delete(self, path: Path) -> None:
        path.unlink(missing_ok=True)

    def delete_extraction(self, slug: str) -> None:
        self.events.append(f"cache {slug}")

    def export(self, _path: Path, slug: str) -> None:
        self.events.append(f"export {slug}")


class Summarizer:
    def __init__(self, error: Exception | None = None) -> None:
        self.error, self.calls = error, 0

    def summarize(self, *_args: Any, instruction: str | None = None) -> None:
        self.calls += 1
        if self.error:
            raise self.error
        _args[3].write_text(f"résumé {instruction}", encoding="utf-8")


Build = Callable[..., tuple[DocumentService, Any, list[str]]]


@pytest.fixture
def build(tmp_path: Path) -> Build:
    def service(engines: dict[str, str], error: Exception | None = None) -> Any:
        said: list[str] = []

        def engine(name: str, text: str) -> Callable[[DocumentRequest], Path]:
            path = tmp_path / f"{name}.txt"
            path.write_text(text, encoding="utf-8")
            return lambda _request: path

        tools = DocumentTools(
            store=FolderDocuments(tmp_path),
            engines={name: engine(name, text) for name, text in engines.items()},
            plan=lambda _path: PdfEnginePlan("text", list(engines), LOW, {}),
            collect_evidence=lambda _request, _base: None,
            summarizer=Summarizer(error),  # type: ignore[arg-type]
            progress=said.append,
        )
        return DocumentService(tools), tools, said

    return service


def test_the_next_engine_is_tried_when_the_text_is_too_poor(build: Build, tmp_path: Path) -> None:
    service, tools, said = build({"mineru": "rien", "text": TEXT})
    request = DocumentRequest(
        tmp_path / "livre.pdf", instruction="Risque", export_graphipy=True, delete_cache=True
    )
    output = service.summarize(request)
    assert output.read_text(encoding="utf-8") == "résumé Risque"
    assert any("mineru fallback" in line for line in said)
    assert tools.store.events == ["export livre", "cache livre"]


def test_a_poor_text_is_never_sent_to_the_ai(build: Build, tmp_path: Path) -> None:
    service, tools, _said = build({"text": "trop court"})
    for engine, reason in (
        ("auto", "No PDF engine"),
        ("text", "weak or empty"),
        ("magie", "engine must"),
    ):
        with pytest.raises((RuntimeError, ValueError), match=reason):
            service.summarize(DocumentRequest(tmp_path / "livre.pdf", engine))
    assert tools.summarizer.calls == 0


def test_a_result_is_replaced_only_on_request(build: Build, tmp_path: Path) -> None:
    service, tools, _said = build({"text": TEXT})
    request = DocumentRequest(tmp_path / "livre.pdf")
    service.summarize(request)
    with pytest.raises(FileExistsError):
        service.summarize(request)
    service.summarize(replace(request, overwrite=True))
    assert tools.summarizer.calls == 2


def test_the_local_work_survives_an_unavailable_ai(build: Build, tmp_path: Path) -> None:
    service, tools, said = build({"text": TEXT}, LLMError("panne"))
    output = service.summarize(DocumentRequest(tmp_path / "livre.pdf", export_graphipy=True))
    assert "summary_unavailable" in output.read_text(encoding="utf-8")
    assert (tmp_path / "livre.transcription.md").read_text(encoding="utf-8").endswith("utile.\n")
    assert '"error": "panne"' in (tmp_path / "livre.summary-error.json").read_text(encoding="utf-8")
    assert tools.store.events == []
    assert any("ignoré" in line for line in said)


def test_a_folder_continues_after_a_failure(build: Build, tmp_path: Path) -> None:
    folder = tmp_path / "pdf"
    folder.mkdir()
    for name in ("a.pdf", "b.pdf"):
        (folder / name).write_bytes(b"pdf")
    (tmp_path / "a.md").write_text("déjà là", encoding="utf-8")
    service, _tools, said = build({"text": TEXT})
    outputs = service.summarize_folder(folder, DocumentRequest(folder))
    assert [path.name for path in outputs] == ["b.md"]
    assert any("a.pdf" in line for line in said)


def test_a_dry_run_explains_and_writes_nothing(build: Build, tmp_path: Path) -> None:
    service, tools, said = build({"text": TEXT})
    output = service.summarize(DocumentRequest(tmp_path / "livre.pdf", dry_run=True, max_pages=3))
    assert not output.exists()
    assert tools.summarizer.calls == 0
    assert "[dry-run] Max pages: 3" in said
    assert "[dry-run] Engine order: text" in said


def test_complexity_is_measured_on_a_real_file(tmp_path: Path) -> None:
    pdf = tmp_path / "livre.pdf"
    pdf.write_bytes(fixed_pdf([["Un texte simple."] * 3]))
    measured = analyze_pdf_complexity(pdf)
    assert (measured.page_count, measured.scanned_likely) == (1, False)


@pytest.mark.parametrize(
    ("measures", "level"),
    [
        ((1, 900, 0, 0, 0, False), "low"),
        ((1, 100, 0, 0, 0, False), "low"),
        ((60, 500, 3, 0, 0, False), "medium"),
        ((150, 500, 8, 0, 0, False), "high"),
        ((1, 0, 1, 0, 0, True), "high"),
    ],
)
def test_complexity_levels(measures: Any, level: str) -> None:
    assert classify(*measures)[0] == level


def test_a_long_document_is_sampled_from_start_to_end() -> None:
    assert pages_to_sample(0, 8) == []
    assert pages_to_sample(3, 8) == [0, 1, 2]
    assert pages_to_sample(400, 8) == [0, 1, 2, 100, 200, 300, 398, 399]
