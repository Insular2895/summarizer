"""Essayer les moteurs de lecture jusqu'à un texte utilisable."""

from __future__ import annotations

from pathlib import Path

from src.adapters.pdf.engines_adapter import build_pdf_engine_plan
from src.adapters.pdf.marker_adapter import extract_pdf_with_marker
from src.adapters.pdf.mineru_adapter import extract_pdf_with_mineru
from src.adapters.pdf.ocrmypdf_adapter import extract_pdf_with_ocrmypdf
from src.adapters.pdf.pypdf_adapter import extract_pdf_with_pypdf
from src.domains.documents.markdown_rules import is_usable_markdown
from src.shared.console import console


def extract_pdf(
    file_path: Path,
    cache_dir: Path,
    engine: str,
    max_pages: int | None = None,
    ocr_language: str = "eng",
) -> Path:
    if engine == "mineru":
        return extract_pdf_with_mineru(file_path, cache_dir, max_pages=max_pages)
    if engine == "marker":
        return extract_pdf_with_marker(file_path, cache_dir)
    if engine == "ocrmypdf":
        return extract_pdf_with_ocrmypdf(
            file_path,
            cache_dir,
            max_pages=max_pages,
            language=ocr_language,
        )
    if engine == "text":
        return extract_pdf_with_pypdf(file_path, cache_dir, max_pages=max_pages)
    if engine not in {"auto", "smart"}:
        raise ValueError("engine must be auto, smart, mineru, marker, ocrmypdf or text")

    plan = build_pdf_engine_plan(file_path)
    console.print(f"[cyan]PDF complexity:[/] {plan.complexity.complexity}")
    console.print(f"[cyan]Engine order:[/] {' -> '.join(plan.fallback_order)}")
    last_error: Exception | None = None
    for candidate in plan.fallback_order:
        try:
            markdown = extract_pdf(
                file_path,
                cache_dir,
                candidate,
                max_pages=max_pages,
                ocr_language=ocr_language,
            )
            if is_usable_markdown(markdown.read_text(encoding="utf-8", errors="ignore")):
                return markdown
            raise RuntimeError(f"{candidate} produced weak or empty Markdown.")
        except Exception as exc:
            last_error = exc
            console.print(f"[yellow]{candidate} fallback:[/] {exc}")
    raise RuntimeError(f"No PDF engine produced usable Markdown: {last_error}") from last_error
