"""Copie prête pour Graphipy."""

from __future__ import annotations

import re
from pathlib import Path

from src.config.paths import project_path
from src.storage.files_repository import ensure_dir


def export_graphipy_ready(source_path: Path, slug: str, output_dir: Path | None = None) -> Path:
    output_dir = output_dir or project_path("output", "graphipy_ready")
    ensure_dir(output_dir)
    content = source_path.read_text(encoding="utf-8")
    content = re.sub(r"^model_used:.*\n", "", content, flags=re.MULTILINE)
    target = output_dir / f"{slug}.md"
    target.write_text(content, encoding="utf-8")
    return target
