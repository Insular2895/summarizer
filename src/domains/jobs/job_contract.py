"""L'état d'une vidéo et celui d'une playlist."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class VideoStatus:
    url: str
    title: str = ""
    status: str = "pending"
    output_path: str | None = None
    kept: bool = False
    error: str | None = None
    model_used: str | None = None


@dataclass
class JobManifest:
    playlist_title: str
    videos: list[VideoStatus] = field(default_factory=list)

    def upsert_video(self, status: VideoStatus) -> None:
        for index, current in enumerate(self.videos):
            if current.url == status.url:
                self.videos[index] = status
                return
        self.videos.append(status)

    def get(self, url: str) -> VideoStatus | None:
        return next((video for video in self.videos if video.url == url), None)


def manifest_summary(manifest: JobManifest) -> dict[str, Any]:
    return {
        "done": sum(1 for video in manifest.videos if video.status == "done"),
        "failed": sum(1 for video in manifest.videos if video.status == "failed"),
        "kept": sum(1 for video in manifest.videos if video.kept),
    }
