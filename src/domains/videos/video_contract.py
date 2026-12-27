"""Une vidéo, les options d'un passage, et ce que ce domaine demande au reste du programme."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from src.domains.jobs import JobManifest
from src.domains.summaries import VideoSummarizer

Progress = Callable[[str], None]


@dataclass(frozen=True)
class YouTubeVideo:
    url: str
    title: str
    video_id: str
    slug: str


@dataclass(frozen=True)
class VideoOptions:
    ask_each: bool = False
    keep_all: bool = False
    export_graphipy: bool = False
    delete_cache: bool = False
    overwrite: bool = False
    dry_run: bool = False
    summary_focus: str | None = None


class VideoSource(Protocol):
    def get_video_info(self, url: str) -> YouTubeVideo: ...

    def list_playlist(self, url: str) -> tuple[str, list[YouTubeVideo]]: ...

    def download_subtitles(self, url: str, slug: str) -> Path: ...


class VideoStore(Protocol):
    def summary_path(self, slug: str, folder: str | None = None) -> Path: ...

    def exists(self, path: Path) -> bool: ...

    def read_text(self, path: Path) -> str: ...

    def save_transcript(self, slug: str, text: str, timed_text: str = "") -> None: ...

    def delete_transcript(self, slug: str) -> None: ...

    def delete(self, path: Path) -> None: ...

    def export(self, path: Path, slug: str) -> None: ...


class JobStore(Protocol):
    def load(self, name: str, title: str) -> JobManifest: ...

    def save(self, name: str, manifest: JobManifest) -> Path: ...


@dataclass(frozen=True)
class VideoTools:
    source: VideoSource
    store: VideoStore
    jobs: JobStore
    summarizer: VideoSummarizer
    progress: Progress
    ask: Callable[[str], str]
