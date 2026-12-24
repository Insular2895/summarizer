"""Du PDF à la synthèse. Le travail local est écrit avant tout appel à une IA."""

from __future__ import annotations

from dataclasses import replace
from pathlib import Path

from src.domains.documents.document_contract import (
    DocumentFiles,
    DocumentRequest,
    DocumentTools,
)
from src.domains.documents.extraction_service import AUTOMATIC, extract_pdf
from src.domains.documents.markdown_rules import clean_markdown, is_usable_markdown
from src.domains.documents.output_rules import (
    summary_error_report,
    transcription_text,
    unavailable_summary_text,
)
from src.domains.models import LLMError


class DocumentService:
    def __init__(self, tools: DocumentTools) -> None:
        self.tools, self.store, self.progress = tools, tools.store, tools.progress

    def summarize(self, request: DocumentRequest) -> Path:
        files = self.store.files(request.file_path)
        if request.dry_run:
            self._announce(request, files)
            return files.summary
        self._make_room(files, request.overwrite)
        markdown = self._transcribe(request, files)
        self._collect_evidence(request, files)
        self.progress("[5/8] Synthèse Gemini")
        summarized = self._summarize(request, files, markdown)
        if request.export_graphipy:
            self._export(files, summarized)
        if request.delete_cache:
            self.store.delete_extraction(files.slug)
        self.progress("[8/8] Terminé")
        return files.summary

    def summarize_folder(self, folder: Path, request: DocumentRequest) -> list[Path]:
        """Un document en échec n'arrête pas les suivants."""
        outputs: list[Path] = []
        for file_path in sorted(folder.glob("*.pdf")):
            try:
                outputs.append(self.summarize(replace(request, file_path=file_path)))
            except Exception as error:
                self.progress(f"[red]PDF failed:[/] {file_path.name} - {error}")
        return outputs

    def _announce(self, request: DocumentRequest, files: DocumentFiles) -> None:
        lines = [
            f"PDF: {request.file_path}",
            f"Engine: {request.engine} / mode: {request.mode}",
            *([] if request.max_pages is None else [f"Max pages: {request.max_pages}"]),
            f"OCR language: {request.ocr_language}",
            f"Technical evidence: {request.technical_evidence}",
            f"Gemini visual review: {request.visual_review}",
        ]
        if request.engine in AUTOMATIC:
            plan = self.tools.plan(request.file_path)
            lines += [
                f"Complexity: {plan.complexity.complexity}",
                f"Reasons: {', '.join(plan.complexity.reasons)}",
                f"Engine order: {' -> '.join(plan.fallback_order)}",
                f"Available engines: {plan.available_engines}",
            ]
        for line in [*lines, f"Output: {files.summary}"]:
            self.progress(f"[dry-run] {line}")

    def _make_room(self, files: DocumentFiles, overwrite: bool) -> None:
        """Un résultat existant n'est remplacé que sur demande."""
        if self.store.exists(files.summary) and not overwrite:
            raise FileExistsError(f"Output already exists: {files.summary}. Use --overwrite.")
        if overwrite:
            for path in files.produced:
                self.store.delete(path)

    def _transcribe(self, request: DocumentRequest, files: DocumentFiles) -> str:
        self.progress("[1/8] Extraction PDF")
        markdown = self.store.read_text(extract_pdf(self.tools, request))
        if not is_usable_markdown(markdown):
            raise RuntimeError("PDF extraction produced weak or empty Markdown.")
        self.progress("[2/8] Nettoyage Markdown")
        cleaned = clean_markdown(markdown)
        self.store.write_text(files.transcription, transcription_text(request.file_path, cleaned))
        self.progress(f"[3/8] Transcription Markdown: {files.transcription}")
        return cleaned

    def _collect_evidence(self, request: DocumentRequest, files: DocumentFiles) -> None:
        if not request.technical_evidence:
            return
        review = self.tools.collect_evidence(request, files.summary.with_suffix(""))
        if review is not None:
            self.progress(
                f"[cyan]Evidence:[/] {review.elements_detected} elements, "
                f"{review.gemini_calls} visual checks, {review.sidecar_path}"
            )

    def _summarize(self, request: DocumentRequest, files: DocumentFiles, markdown: str) -> bool:
        source = request.file_path
        try:
            self.tools.summarizer.summarize(
                source.stem, source.name, markdown, files.summary, instruction=request.instruction
            )
        except LLMError as error:
            self.store.write_text(files.summary, unavailable_summary_text(source, files))
            self.store.write_json(files.summary_error, summary_error_report(files, error))
            self.progress(
                "[yellow][6/8] Synthèse Gemini indisponible; transcription et preuves "
                f"conservées: {files.summary}[/]"
            )
            return False
        self.store.delete(files.summary_error)
        self.progress(f"[6/8] Synthèse Markdown: {files.summary}")
        return True

    def _export(self, files: DocumentFiles, summarized: bool) -> None:
        if summarized:
            self.store.export(files.summary, files.slug)
            self.progress("[7/8] Export Graphipy")
        else:
            self.progress("[yellow][7/8] Export Graphipy ignoré: synthèse indisponible.[/]")
