"""Essayer les moteurs de lecture jusqu'à un texte utilisable."""

from __future__ import annotations

from pathlib import Path

from src.domains.documents.document_contract import DocumentRequest, DocumentTools
from src.domains.documents.markdown_rules import is_usable_markdown

AUTOMATIC = {"auto", "smart"}


def extract_pdf(tools: DocumentTools, request: DocumentRequest) -> Path:
    if request.engine in tools.engines:
        return tools.engines[request.engine](request)
    if request.engine not in AUTOMATIC:
        raise ValueError("engine must be auto, smart, mineru, marker, ocrmypdf or text")
    plan = tools.plan(request.file_path)
    tools.progress(f"[cyan]PDF complexity:[/] {plan.complexity.complexity}")
    tools.progress(f"[cyan]Engine order:[/] {' -> '.join(plan.fallback_order)}")
    last_error: Exception | None = None
    for engine in plan.fallback_order:
        try:
            return _usable(tools, engine, tools.engines[engine](request))
        except Exception as error:
            last_error = error
            tools.progress(f"[yellow]{engine} fallback:[/] {error}")
    raise RuntimeError(f"No PDF engine produced usable Markdown: {last_error}") from last_error


def _usable(tools: DocumentTools, engine: str, markdown: Path) -> Path:
    if not is_usable_markdown(tools.store.read_text(markdown)):
        raise RuntimeError(f"{engine} produced weak or empty Markdown.")
    return markdown
