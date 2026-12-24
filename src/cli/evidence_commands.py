"""Commandes sur les preuves techniques."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.adapters.desktop_adapter import open_with_desktop
from src.cli.app import app, console, readable_errors
from src.composition import evidence_tools
from src.config.paths import project_path
from src.domains.evidence import (
    BoundingBox,
    apply_human_review,
    create_human_review_template,
    evaluate_regression_manifest,
    evaluate_sidecar,
    inspect_pdf_element,
)
from src.storage.json_repository import read_json, write_json

EVIDENCE_IMAGES = ("full_page_original.png", "element_crop_normalized.png")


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
    with readable_errors():
        parsed_bbox = _parse_bbox(bbox) if bbox else None
        packet = inspect_pdf_element(
            evidence_tools(),
            file,
            pdf_page,
            project_path("cache", "pdf_evidence_inspection"),
            element_id=element_id,
            bbox=parsed_bbox,
            dpi=dpi,
            include_context=include_context,
            ocr_language=ocr_language,
        )
        if open_images:
            for name in EVIDENCE_IMAGES:
                open_with_desktop(packet / name)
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
    with readable_errors():
        annotations = evidence_tools(annotations_dir).store.annotations()
        report = evaluate_sidecar(read_json(sidecar), annotations)
        if output is not None:
            write_json(output, report)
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
    with readable_errors():
        if manifest is None:
            manifest = project_path("tests", "golden", "pdf_evidence", "manifest.json")
        report = evaluate_regression_manifest(read_json(manifest))
        if output is not None:
            write_json(output, report)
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
    with readable_errors():
        result = create_human_review_template(
            evidence_tools().store,
            sidecar,
            element_id,
            output=output,
            visual_review_path=visual_review,
        )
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
    with readable_errors():
        resolved_sidecar, verified_markdown = apply_human_review(
            evidence_tools().store,
            sidecar,
            review,
            output_sidecar=output_sidecar,
            output_markdown=output_markdown,
        )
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
