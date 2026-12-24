"""Une vidéo connue du moteur."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class YouTubeVideo:
    url: str
    title: str
    video_id: str
    slug: str
