"""Du PDF à la synthèse."""

from __future__ import annotations

import json
from pathlib import Path

from src.adapters.pdf.engines_adapter import build_pdf_engine_plan
from src.config.paths import project_path
from src.config.settings import load_settings
from src.domains.documents.extraction_service import extract_pdf
from src.domains.documents.markdown_rules import clean_markdown, is_usable_markdown
from src.domains.evidence.evidence_service import TechnicalPdfEvidencePipeline
from src.domains.models.model_contract import LLMError
from src.domains.summaries.pdf_summary_service import PdfSummarizer
from src.shared.console import console
from src.shared.slug_rules import safe_slug
from src.storage.export_repository import export_graphipy_ready
from src.storage.retention_repository import safe_delete


def run_pdf(
    file_path: Path,
    engine: str = "auto",
    mode: str = "deep",
    user_instruction: str | None = None,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    dry_run: bool = False,
    max_pages: int | None = None,
    ocr_language: str = "eng",
    technical_evidence: bool = True,
    visual_review: bool = True,
) -> Path:
    slug = safe_slug(file_path.stem, "book")
    output_path = project_path("output", "books", f"{slug}.md")
    summary_error_path = output_path.with_suffix(".summary-error.json")
    cache_dir = project_path("cache", "pdf_md")
    if dry_run:
        console.print(f"[dry-run] PDF: {file_path}")
        console.print(f"[dry-run] Engine: {engine} / mode: {mode}")
        if max_pages is not None:
            console.print(f"[dry-run] Max pages: {max_pages}")
        console.print(f"[dry-run] OCR language: {ocr_language}")
        console.print(f"[dry-run] Technical evidence: {technical_evidence}")
        console.print(f"[dry-run] Gemini visual review: {visual_review}")
        if engine in {"auto", "smart"}:
            plan = build_pdf_engine_plan(file_path)
            console.print(f"[dry-run] Complexity: {plan.complexity.complexity}")
            console.print(f"[dry-run] Reasons: {', '.join(plan.complexity.reasons)}")
            console.print(f"[dry-run] Engine order: {' -> '.join(plan.fallback_order)}")
            console.print(f"[dry-run] Available engines: {plan.available_engines}")
        console.print(f"[dry-run] Output: {output_path}")
        return output_path
    if output_path.exists() and not overwrite:
        raise FileExistsError(f"Output already exists: {output_path}. Use --overwrite.")
    if overwrite:
        safe_delete(output_path)
        safe_delete(summary_error_path)
        safe_delete(output_path.with_name(f"{slug}.transcription.md"))
        safe_delete(output_path.with_name(f"{slug}.sidecar.json"))
        safe_delete(output_path.with_name(f"{slug}.quality.json"))
        safe_delete(output_path.with_name(f"{slug}.evidence"))
    console.print("[1/8] Extraction PDF")
    markdown_path = extract_pdf(
        file_path,
        cache_dir,
        engine,
        max_pages=max_pages,
        ocr_language=ocr_language,
    )
    markdown = markdown_path.read_text(encoding="utf-8", errors="ignore")
    if not is_usable_markdown(markdown):
        raise RuntimeError("PDF extraction produced weak or empty Markdown.")
    console.print("[2/8] Nettoyage Markdown")
    cleaned = clean_markdown(markdown)
    transcription_path = output_path.with_name(f"{slug}.transcription.md")
    transcription_path.parent.mkdir(parents=True, exist_ok=True)
    transcription_path.write_text(
        "---\n"
        f'title: "{file_path.stem.replace(chr(34), chr(39))}"\n'
        f'source_file: "{file_path.name.replace(chr(34), chr(39))}"\n'
        "artifact_type: technical_pdf_transcription\n"
        "status: extracted_to_review\n"
        "---\n\n" + cleaned.strip() + "\n",
        encoding="utf-8",
    )
    console.print(f"[3/8] Transcription Markdown: {transcription_path}")

    if technical_evidence:
        settings = load_settings().get("pdf", {}).get("evidence", {})
        evidence_enabled = bool(settings.get("enabled", True))
        if evidence_enabled:
            console.print("[4/8] Evidence packets et sidecar canonique")
            review = TechnicalPdfEvidencePipeline(
                dpi=int(settings.get("dpi", 350)),
                visual_review_enabled=visual_review
                and bool(settings.get("visual_review_enabled", True)),
                max_visual_calls=int(settings.get("max_visual_calls_per_document", 40)),
                include_context=bool(settings.get("include_context", False)),
                ocr_language=ocr_language,
                ocr_min_native_characters=int(settings.get("ocr_min_native_characters", 120)),
            ).run(file_path, output_path.with_suffix(""), max_pages=max_pages)
            console.print(
                f"[cyan]Evidence:[/] {review.elements_detected} elements, "
                f"{review.gemini_calls} visual checks, {review.sidecar_path}"
            )
    console.print("[5/8] Synthèse Gemini")
    summary_available = True
    try:
        output_path, _model = PdfSummarizer().summarize(
            file_path.stem,
            file_path.name,
            cleaned,
            output_path,
            instruction=user_instruction,
        )
        safe_delete(summary_error_path)
        console.print(f"[6/8] Synthèse Markdown: {output_path}")
    except LLMError as exc:
        summary_available = False
        write_summary_unavailable(
            output_path,
            summary_error_path,
            file_path=file_path,
            transcription_path=transcription_path,
            error=exc,
        )
        console.print(
            "[yellow][6/8] Synthèse Gemini indisponible; transcription et preuves "
            f"conservées: {output_path}[/]"
        )
    if export_graphipy and summary_available:
        export_graphipy_ready(output_path, slug)
        console.print("[7/8] Export Graphipy")
    elif export_graphipy:
        console.print("[yellow][7/8] Export Graphipy ignoré: synthèse indisponible.[/]")
    if delete_cache:
        safe_delete(cache_dir / slug)
    console.print("[8/8] Terminé")
    return output_path


def run_pdf_batch(directory: Path, **kwargs: object) -> list[Path]:
    outputs: list[Path] = []
    for file_path in sorted(directory.glob("*.pdf")):
        try:
            outputs.append(run_pdf(file_path, **kwargs))
        except Exception as exc:
            console.print(f"[red]PDF failed:[/] {file_path.name} - {exc}")
    return outputs


def write_summary_unavailable(
    output_path: Path,
    error_path: Path,
    *,
    file_path: Path,
    transcription_path: Path,
    error: Exception,
) -> None:
    """Keep a successful local transcription usable when optional Gemini fails."""
    safe_error = str(error).replace("\x00", "")[:2000]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        "---\n"
        f'title: "{file_path.stem.replace(chr(34), chr(39))}"\n'
        f'source_file: "{file_path.name.replace(chr(34), chr(39))}"\n'
        "artifact_type: technical_pdf_summary\n"
        "status: summary_unavailable\n"
        "---\n\n"
        "# Synthèse distante indisponible\n\n"
        "La transcription locale, le sidecar canonique, les preuves visuelles et le "
        "rapport qualité restent valides. La synthèse Gemini est un artefact optionnel "
        "et n'a pas été fabriquée localement.\n\n"
        f"- Transcription : `{transcription_path.name}`\n"
        f"- Rapport d'erreur : `{error_path.name}`\n",
        encoding="utf-8",
    )
    error_path.write_text(
        json.dumps(
            {
                "schema_version": "1.0",
                "status": "summary_unavailable",
                "error_type": type(error).__name__,
                "error": safe_error,
                "transcription_path": str(transcription_path),
                "summary_path": str(output_path),
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
