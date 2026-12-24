"""Le texte des fichiers écrits avant ou à la place de la synthèse."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.domains.documents.document_contract import DocumentFiles


def transcription_text(source: Path, markdown: str) -> str:
    header = _header(source, "technical_pdf_transcription", "extracted_to_review")
    return f"{header}\n{markdown.strip()}\n"


def unavailable_summary_text(source: Path, files: DocumentFiles) -> str:
    header = _header(source, "technical_pdf_summary", "summary_unavailable")
    return (
        f"{header}\n"
        "# Synthèse distante indisponible\n\n"
        "La transcription locale, le sidecar canonique, les preuves visuelles et le "
        "rapport qualité restent valides. La synthèse Gemini est un artefact optionnel "
        "et n'a pas été fabriquée localement.\n\n"
        f"- Transcription : `{files.transcription.name}`\n"
        f"- Rapport d'erreur : `{files.summary_error.name}`\n"
    )


def summary_error_report(files: DocumentFiles, error: Exception) -> dict[str, Any]:
    return {
        "schema_version": "1.0",
        "status": "summary_unavailable",
        "error_type": type(error).__name__,
        "error": str(error).replace("\x00", "")[:2000],
        "transcription_path": str(files.transcription),
        "summary_path": str(files.summary),
    }


def _header(source: Path, artifact_type: str, status: str) -> str:
    title, name = (value.replace('"', "'") for value in (source.stem, source.name))
    return (
        f'---\ntitle: "{title}"\nsource_file: "{name}"\n'
        f"artifact_type: {artifact_type}\nstatus: {status}\n---\n"
    )
