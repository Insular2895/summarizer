"""Retrouver le texte écrit par un moteur externe."""

from __future__ import annotations

from pathlib import Path


def largest_markdown(folder: Path, engine: str) -> Path:
    """Un moteur peut écrire plusieurs fichiers ; le plus gros est le document."""
    candidates = sorted(folder.rglob("*.md"), key=lambda path: path.stat().st_size, reverse=True)
    if not candidates:
        raise RuntimeError(f"{engine} did not produce a Markdown file.")
    return candidates[0]
