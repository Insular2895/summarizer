"""La demande d'un programme hôte. Tout champ inconnu ou douteux est refusé avant le travail."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path, PurePosixPath
from typing import Any

from src.domains.documents import DocumentRequest

ENGINES = {"auto", "text", "ocrmypdf", "mineru", "marker"}
TYPES: Mapping[str, type] = {
    "file": str,
    "engine": str,
    "instruction": str,
    "max_pages": int,
    "ocr_language": str,
    "technical_evidence": bool,
    "visual_review": bool,
}


class PayloadError(ValueError):
    """Le début du code (`missing_`, `invalid_`) dit à l'hôte de ne pas réessayer."""


def document_request(payload: Any, folder: Path) -> DocumentRequest:
    """`file` est un nom dans le dossier de la demande, jamais un chemin de la machine."""
    given = payload.get("input") if isinstance(payload, dict) else None
    if not isinstance(given, dict):
        raise PayloadError("missing_input")
    for name, value in given.items():
        if name not in TYPES or type(value) is not TYPES[name]:
            raise PayloadError("invalid_option")
    if given.get("engine", "auto") not in ENGINES or given.get("max_pages", 1) < 1:
        raise PayloadError("invalid_option")
    options = {name: value for name, value in given.items() if name != "file"}
    return DocumentRequest(_file(given, folder), **options)


def _file(given: dict[str, Any], folder: Path) -> Path:
    name = given.get("file", "")
    if not name:
        raise PayloadError("missing_file")
    if name != PurePosixPath(name).name or "\\" in name or not name.lower().endswith(".pdf"):
        raise PayloadError("invalid_file")
    path = folder / name
    if path.is_symlink() or not path.is_file():
        raise PayloadError("missing_file")
    return path
