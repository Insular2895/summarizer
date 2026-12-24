"""Un dossier de transcriptions : filtre, reprise, échec isolé, choix de garder."""

from __future__ import annotations

from pathlib import Path

import pytest

from src.domains.videos import VideoOptions, VideoService
from tests.fake_videos import video_tools


@pytest.fixture
def folder(tmp_path: Path) -> Path:
    folder = tmp_path / "Ma playlist"
    folder.mkdir()
    for name in ("un.en.txt", "deux.txt", "un-orig.txt", "yt-dlp.log"):
        (folder / name).write_text(f"texte {name}", encoding="utf-8")
    return folder


def _run(tmp_path: Path, folder: Path, options: VideoOptions, answer: str = "") -> tuple:  # type: ignore[type-arg]
    tools = video_tools(tmp_path, answer)
    manifest = VideoService(tools).summarize_source(str(folder), options)
    return tools, manifest


def test_only_transcripts_are_read_and_a_second_run_costs_nothing(
    tmp_path: Path, folder: Path
) -> None:
    options = VideoOptions(export_graphipy=True, delete_cache=True)
    tools, manifest = _run(tmp_path, folder, options)
    assert [title for title, _, _ in tools.summarizer.calls] == ["deux", "un"]
    assert tools.store.exported == ["ma-playlist-deux", "ma-playlist-un"]
    assert [video.status for video in manifest.videos] == ["done", "done"]
    tools, manifest = _run(tmp_path, folder, options)
    assert tools.summarizer.calls == []
    assert len(manifest.videos) == 2


def test_dry_run_and_refusal(tmp_path: Path, folder: Path) -> None:
    tools, manifest = _run(tmp_path, folder, VideoOptions(dry_run=True))
    assert tools.summarizer.calls == []
    assert {video.status for video in manifest.videos} == {"dry-run"}
    _tools, manifest = _run(tmp_path, folder, VideoOptions(ask_each=True), answer="n")
    assert [video.kept for video in manifest.videos] == [False, False]


def test_one_failure_does_not_stop_the_others(tmp_path: Path, folder: Path) -> None:
    tools = video_tools(tmp_path)
    original = tools.summarizer.summarize

    def failing(title: str, *args: object, **options: object) -> object:
        if title == "deux":
            raise RuntimeError("refusé")
        return original(title, *args, **options)

    tools.summarizer.summarize = failing
    manifest = VideoService(tools).summarize_source(str(folder), VideoOptions())
    assert [video.status for video in manifest.videos] == ["failed", "done"]  # type: ignore[union-attr]
