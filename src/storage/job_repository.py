"""Avancement d'une playlist : ce qui permet de reprendre sans repayer."""

from __future__ import annotations

import json
from dataclasses import asdict
from pathlib import Path

from src.config.paths import project_path
from src.domains.jobs import JobManifest, VideoStatus
from src.shared.slug_rules import safe_slug
from src.storage.files_repository import ensure_dir


class JobRepository:
    def __init__(self, folder: Path | None = None) -> None:
        self.folder = folder or project_path("cache", "jobs")

    def path(self, name: str) -> Path:
        return self.folder / f"{safe_slug(name, 'playlist')}_manifest.json"

    def load(self, name: str, title: str) -> JobManifest:
        """Le titre ne sert que si rien n'a encore été enregistré."""
        path = self.path(name)
        if not path.exists():
            return JobManifest(playlist_title=title)
        data = json.loads(path.read_text(encoding="utf-8"))
        return JobManifest(
            playlist_title=data.get("playlist_title", title),
            videos=[VideoStatus(**item) for item in data.get("videos", [])],
        )

    def save(self, name: str, manifest: JobManifest) -> Path:
        path = self.path(name)
        ensure_dir(path.parent)
        text = json.dumps(asdict(manifest), indent=2, ensure_ascii=False) + "\n"
        path.write_text(text, encoding="utf-8")
        return path
