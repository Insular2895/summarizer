"""Commandes sur les preuves techniques."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.cli.app import app, console, fail
from src.config.paths import project_path
from src.domains.evidence.evaluation.golden_service import evaluate_sidecar_file
from src.domains.evidence.evaluation.regression_rules import evaluate_regression_manifest
from src.domains.evidence.evidence_contract import BoundingBox
from src.domains.evidence.packets.inspection_service import inspect_pdf_element
from src.domains.evidence.resolution.resolution_service import (
    apply_human_review,
    create_human_review_template,
)
from src.storage.json_repository import write_json


@app.command("pdf-evidence-inspect")
def pdf_evidence_inspect(
    file: Annotated[Path, typer.Argument(help="Local source PDF (read-only).")],
    pdf_page: Annotated[int, typer.Option("--pdf-page", min=1)],
    element_id: str | None = None,
    bbox: str = "",
    dpi: Annotated[int, typer.Option(min=72, max=600)] = 450,
    include_context: bool = True,
    open_images: bool = False,
    ocr_language: str = "eng",
) -> None:
    try:
        parsed_bbox = _parse_bbox(bbox) if bbox else None
        packet = inspect_pdf_element(
            file,
            pdf_page,
            project_path("cache", "pdf_evidence_inspection"),
            element_id=element_id,
            bbox=parsed_bbox,
            dpi=dpi,
            include_context=include_context,
            open_images=open_images,
            ocr_language=ocr_language,
        )
    except Exception as exc:
        fail(exc)
    console.print(
        {
            "pdf_page_number": pdf_page,
            "pdf_page_index": pdf_page - 1,
            "evidence_packet": str(packet),
            "full_page": str(packet / "full_page_original.png"),
            "crop": str(packet / "element_crop_normalized.png"),
        }
    )


@app.command("pdf-evidence-score")
def pdf_evidence_score(
    sidecar: Annotated[Path, typer.Argument(help="Technical PDF sidecar JSON.")],
    annotations_dir: Annotated[
        Path | None,
        typer.Option("--annotations-dir", help="Human-authored golden annotations."),
    ] = None,
    output: Annotated[
        Path | None,
        typer.Option("--output", help="Optional JSON report path."),
    ] = None,
) -> None:
    """Score a sidecar without modifying the PDF or its transcription."""
    try:
        if annotations_dir is None:
            annotations_dir = project_path("tests", "golden", "pdf_evidence", "annotations")
        report = evaluate_sidecar_file(sidecar, annotations_dir)
        if output is not None:
            write_json(output, report)
    except Exception as exc:
        fail(exc)
    console.print(report)


@app.command("pdf-evidence-regression")
def pdf_evidence_regression(
    manifest: Annotated[
        Path | None,
        typer.Option("--manifest", help="G01-G19 regression manifest."),
    ] = None,
    output: Annotated[
        Path | None,
        typer.Option("--output", help="Optional JSON coverage report path."),
    ] = None,
) -> None:
    """Verify that every G01-G19 case is backed by a named regression test."""
    try:
        if manifest is None:
            manifest = project_path("tests", "golden", "pdf_evidence", "manifest.json")
        report = evaluate_regression_manifest(manifest)
        if output is not None:
            write_json(output, report)
    except Exception as exc:
        fail(exc)
    console.print(report)
    if report["status"] != "pass":
        raise typer.Exit(code=1)


@app.command("pdf-evidence-review-template")
def pdf_evidence_review_template(
    sidecar: Annotated[Path, typer.Argument(help="Technical PDF sidecar JSON.")],
    element_id: Annotated[str, typer.Option("--element-id")],
    output: Annotated[Path, typer.Option("--output")],
    visual_review: Annotated[
        Path | None,
        typer.Option("--visual-review", help="Optional Gemini visual review JSON."),
    ] = None,
) -> None:
    """Prepare an explicit human-review form; it cannot validate content by itself."""
    try:
        result = create_human_review_template(
            sidecar,
            element_id,
            output=output,
            visual_review_path=visual_review,
        )
    except Exception as exc:
        fail(exc)
    console.print({"review_template": str(result), "applicable": False})


@app.command("pdf-evidence-resolve")
def pdf_evidence_resolve(
    sidecar: Annotated[Path, typer.Argument(help="Technical PDF sidecar JSON.")],
    review: Annotated[
        Path,
        typer.Option("--review", help="Explicit human-review JSON."),
    ],
    output_sidecar: Annotated[
        Path | None,
        typer.Option("--output-sidecar", help="New canonical sidecar path."),
    ] = None,
    output_markdown: Annotated[
        Path | None,
        typer.Option("--output-markdown", help="New verified Markdown path."),
    ] = None,
) -> None:
    """Apply a human-approved correction without mutating OCR or source files."""
    try:
        resolved_sidecar, verified_markdown = apply_human_review(
            sidecar,
            review,
            output_sidecar=output_sidecar,
            output_markdown=output_markdown,
        )
    except Exception as exc:
        fail(exc)
    console.print(
        {
            "resolved_sidecar": str(resolved_sidecar),
            "verified_markdown": str(verified_markdown),
        }
    )


def _parse_bbox(value: str) -> BoundingBox:
    try:
        parts = [float(item.strip()) for item in value.split(",")]
    except ValueError as exc:
        raise typer.BadParameter("--bbox must be x0,y0,x1,y1 in PDF points") from exc
    if len(parts) != 4 or parts[2] <= parts[0] or parts[3] <= parts[1]:
        raise typer.BadParameter("--bbox must be x0,y0,x1,y1 with positive area")
    return BoundingBox(*parts)
