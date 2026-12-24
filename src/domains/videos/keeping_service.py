"""Garder ou non un résumé, puis l'exporter."""

from __future__ import annotations

from pathlib import Path

from src.domains.videos.video_contract import VideoOptions, VideoTools

REFUSALS = {"n", "no", "non"}


def keep_or_delete(tools: VideoTools, path: Path, slug: str, options: VideoOptions) -> bool:
    kept = options.keep_all or not options.ask_each or _accepted(tools, path)
    if not kept:
        tools.store.delete(path)
    elif options.export_graphipy:
        tools.store.export(path, slug)
    return kept


def _accepted(tools: VideoTools, path: Path) -> bool:
    answer = tools.ask(f"Garder ce résumé ? {path} [Y/n] ")
    return answer.strip().lower() not in REFUSALS
