"""Les fichiers rendus à l'utilisateur et le texte extrait gardé en cache."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from src.config.paths import project_path
from src.domains.documents import DocumentFiles
from src.shared.slug_rules import safe_slug
from src.storage.export_repository import export_graphipy_ready
from src.storage.retention_repository import safe_delete


def write_text(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


class OutputRepository:
    """Un texte venu d'ailleurs peut contenir des octets invalides : ils sont ignorés."""

    def exists(self, path: Path) -> bool:
        return path.exists()

    def read_text(self, path: Path) -> str:
        return path.read_text(encoding="utf-8", errors="ignore")

    def write_text(self, path: Path, text: str) -> Path:
        return write_text(path, text)

    def delete(self, path: Path) -> None:
        safe_delete(path)

    def export(self, path: Path, slug: str) -> None:
        export_graphipy_ready(path, slug)


class DocumentRepository(OutputRepository):
    """`root` : le dossier du projet, ou celui d'une demande quand un hôte lance le moteur."""

    def __init__(self, root: Path | None = None) -> None:
        self.root = root or project_path()

    @property
    def extraction_cache(self) -> Path:
        return self.root / "cache" / "pdf_md"

    def delete(self, path: Path) -> None:
        safe_delete(path, (self.root / "cache", self.root / "output"))

    def files(self, file_path: Path) -> DocumentFiles:
        slug = safe_slug(file_path.stem, "book")
        return DocumentFiles(slug, self.root / "output" / "books" / f"{slug}.md")

    def write_json(self, path: Path, value: Any) -> Path:
        return write_text(path, json.dumps(value, ensure_ascii=False, indent=2) + "\n")

    def delete_extraction(self, slug: str) -> None:
        self.delete(self.extraction_cache / slug)


class VideoRepository(OutputRepository):
    def summary_path(self, slug: str, folder: str | None = None) -> Path:
        parents = [folder] if folder else []
        return project_path("output", "videos", *parents, f"{slug}.md")

    def save_transcript(self, slug: str, text: str, timed_text: str = "") -> None:
        folder = project_path("cache", "transcripts", slug)
        write_text(folder / f"{slug}.txt", text)
        if timed_text:
            write_text(folder / f"{slug}.horodatage.md", timed_text)

    def delete_transcript(self, slug: str) -> None:
        safe_delete(project_path("cache", "transcripts", slug))
