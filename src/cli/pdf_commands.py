"""Commandes PDF. Les options portent le nom des champs de `DocumentRequest`."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.cli.app import app, chosen_options, console, readable_errors
from src.composition import document_service
from src.domains.documents import DocumentRequest


@app.command()
def pdf(
    context: typer.Context,
    file: Annotated[Path, typer.Option("--file")],
    engine: str = "auto",
    mode: str = "deep",
    instruction: str | None = None,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    max_pages: int | None = None,
    ocr_language: str = "eng",
    technical_evidence: bool = True,
    visual_review: bool = True,
) -> None:
    _summarize(DocumentRequest(file, **chosen_options(context, DocumentRequest)))


@app.command("run-pdf")
def run_pdf_full(
    context: typer.Context,
    file: Annotated[Path, typer.Argument(help="PDF file to summarize.")],
    engine: str = "auto",
    mode: str = "deep",
    instruction: str | None = None,
    export_graphipy: bool = True,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    max_pages: int | None = None,
    ocr_language: str = "eng",
    technical_evidence: bool = True,
    visual_review: bool = True,
) -> None:
    _summarize(DocumentRequest(file, **chosen_options(context, DocumentRequest)))


@app.command("pdf-batch")
def pdf_batch(
    context: typer.Context,
    dir: Annotated[Path, typer.Option("--dir")],
    engine: str = "auto",
    mode: str = "deep",
    instruction: str | None = None,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    max_pages: int | None = None,
    ocr_language: str = "eng",
    technical_evidence: bool = True,
    visual_review: bool = True,
) -> None:
    request = DocumentRequest(dir, **chosen_options(context, DocumentRequest))
    with readable_errors():
        outputs = document_service(console.print).summarize_folder(dir, request)
    console.print(f"Generated: {len(outputs)}")


def _summarize(request: DocumentRequest) -> None:
    with readable_errors():
        output = document_service(console.print).summarize(request)
    console.print(f"Output: {output}")
