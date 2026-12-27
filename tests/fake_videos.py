"""Une playlist, un disque et une IA en mémoire."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.domains.videos import VideoTools, YouTubeVideo
from src.storage.job_repository import JobRepository
from src.storage.output_repository import OutputRepository

VIDEOS = [YouTubeVideo(f"https://example.test/{name}", name, name, name) for name in "ab"]


class FakeSource:
    def __init__(self, folder: Path, without_subtitles: str = "") -> None:
        self.folder, self.without_subtitles = folder, without_subtitles
        self.calls: list[str] = []

    def get_video_info(self, url: str) -> YouTubeVideo:
        return next(video for video in VIDEOS if video.url == url)

    def list_playlist(self, _url: str) -> tuple[str, list[YouTubeVideo]]:
        return "My playlist", VIDEOS

    def download_subtitles(self, url: str, slug: str) -> Path:
        self.calls.append(url)
        if slug == self.without_subtitles:
            raise RuntimeError("No subtitles found")
        path = self.folder / f"{slug}.srt"
        path.write_text(f"1\n00:00:01,000 --> 00:00:02,000\nTexte {slug}\n", encoding="utf-8")
        return path


class FolderStore(OutputRepository):
    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.exported: list[str] = []

    def summary_path(self, slug: str, folder: str | None = None) -> Path:
        return self.folder / (folder or "videos") / f"{slug}.md"

    def save_transcript(self, slug: str, text: str, timed_text: str = "") -> None:
        self.write_text(self.folder / f"{slug}.txt", text)

    def delete_transcript(self, slug: str) -> None:
        (self.folder / f"{slug}.txt").unlink()

    def delete(self, path: Path) -> None:
        path.unlink()

    def export(self, _path: Path, slug: str) -> None:
        self.exported.append(slug)


class FakeSummarizer:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str, str | None]] = []

    def summarize(
        self, title: str, _url: str, transcript: str, output: Path, summary_focus: str | None = None
    ) -> tuple[Path, str]:
        self.calls.append((title, transcript, summary_focus))
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text("résumé", encoding="utf-8")
        return output, "modèle"


def video_tools(folder: Path, answer: str = "", without_subtitles: str = "") -> Any:
    return VideoTools(
        source=FakeSource(folder, without_subtitles),
        store=FolderStore(folder),
        jobs=JobRepository(folder / "jobs"),
        summarizer=FakeSummarizer(),  # type: ignore[arg-type]
        progress=lambda _message: None,
        ask=lambda _question: answer,
    )
