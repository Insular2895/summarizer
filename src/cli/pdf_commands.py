"""Commandes PDF."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.cli.app import app, console, fail
from src.domains.documents.document_service import run_pdf, run_pdf_batch


@app.command()
def pdf(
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
    _ = resume
    try:
        output = run_pdf(
            file,
            engine=engine,
            mode=mode,
            user_instruction=instruction,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            max_pages=max_pages,
            ocr_language=ocr_language,
            technical_evidence=technical_evidence,
            visual_review=visual_review,
        )
    except Exception as exc:
        fail(exc)
    console.print(f"Output: {output}")


@app.command("run-pdf")
def run_pdf_full(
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
    _ = resume
    try:
        output = run_pdf(
            file,
            engine=engine,
            mode=mode,
            user_instruction=instruction,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            max_pages=max_pages,
            ocr_language=ocr_language,
            technical_evidence=technical_evidence,
            visual_review=visual_review,
        )
    except Exception as exc:
        fail(exc)
    console.print(f"Output: {output}")


@app.command("pdf-batch")
def pdf_batch(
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
    _ = resume
    try:
        outputs = run_pdf_batch(
            dir,
            engine=engine,
            mode=mode,
            user_instruction=instruction,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            max_pages=max_pages,
            ocr_language=ocr_language,
            technical_evidence=technical_evidence,
            visual_review=visual_review,
        )
    except Exception as exc:
        fail(exc)
    console.print(f"Generated: {len(outputs)}")
