"""Le texte tiré d'un fichier de sous-titres."""

from __future__ import annotations

from pathlib import Path

from src.domains.videos.subtitle_rules import subtitle_to_text


def convert_srt_to_text(input_path: Path, output_path: Path) -> Path:
    text = subtitle_to_text(input_path.read_text(encoding="utf-8", errors="ignore"))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(text, encoding="utf-8")
    return output_path
