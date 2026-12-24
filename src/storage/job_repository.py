"""Où est rangé l'avancement d'une playlist."""

from __future__ import annotations

from pathlib import Path

from src.config.paths import project_path
from src.shared.slug_rules import safe_slug


def manifest_path_for_playlist(title_or_url: str) -> Path:
    return project_path("cache", "jobs", f"{safe_slug(title_or_url, 'playlist')}_manifest.json")
