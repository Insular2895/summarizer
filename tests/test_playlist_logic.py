from pathlib import Path

import pytest

from src.domains.videos import VideoOptions, VideoService
from src.domains.videos.video_service import summarize_video
from tests.fake_videos import VIDEOS, video_tools

PLAYLIST = "https://youtube.test/playlist?list=abc"


def test_process_video_failure_can_be_handled_per_video(tmp_path: Path) -> None:
    tools = video_tools(tmp_path, without_subtitles="a")

    with pytest.raises(RuntimeError, match="No subtitles found"):
        summarize_video(tools, VIDEOS[0], VideoOptions())

    assert tools.source.calls == ["https://example.test/a"]


def test_playlist_passes_summary_focus_to_each_video(tmp_path: Path) -> None:
    tools = video_tools(tmp_path)
    options = VideoOptions(summary_focus="Priorise les mécanismes techniques.")

    VideoService(tools).summarize_playlist(PLAYLIST, options)

    focus = "Priorise les mécanismes techniques."
    assert tools.summarizer.calls == [("a", "Texte a\n", focus), ("b", "Texte b\n", focus)]


def test_a_resumed_playlist_only_retries_the_failed_video(tmp_path: Path) -> None:
    first = VideoService(video_tools(tmp_path, without_subtitles="b"))
    manifest = first.summarize_playlist(PLAYLIST, VideoOptions())
    assert [video.status for video in manifest.videos] == ["done", "failed"]

    tools = video_tools(tmp_path)
    resumed = VideoService(tools).summarize_playlist(PLAYLIST, VideoOptions(), resume=True)

    assert [video.status for video in resumed.videos] == ["done", "done"]
    assert tools.source.calls == ["https://example.test/b"]


def test_a_refused_summary_is_deleted_and_not_exported(tmp_path: Path) -> None:
    tools = video_tools(tmp_path, answer="non")
    options = VideoOptions(ask_each=True, export_graphipy=True)

    status = VideoService(tools).summarize_url(VIDEOS[0].url, options)

    assert status.kept is False
    assert not Path(str(status.output_path)).exists()
    assert tools.store.exported == []


def test_an_existing_summary_is_not_paid_twice(tmp_path: Path) -> None:
    tools = video_tools(tmp_path)
    service = VideoService(tools)
    service.summarize_url(VIDEOS[0].url, VideoOptions(delete_cache=True, export_graphipy=True))
    service.summarize_url(VIDEOS[0].url, VideoOptions())

    assert len(tools.summarizer.calls) == 1
    assert tools.store.exported == ["a"]
    assert not (tmp_path / "a.txt").exists()


def test_a_list_ignores_comments_and_notes_unknown_urls(tmp_path: Path) -> None:
    urls = tmp_path / "liste.txt"
    urls.write_text(f"# titre\n\n{VIDEOS[0].url}\nhttps://inconnu.test\n", encoding="utf-8")

    manifest = VideoService(video_tools(tmp_path)).summarize_list(urls, VideoOptions())

    assert [video.status for video in manifest.videos] == ["done", "failed"]


@pytest.mark.parametrize(("source", "count"), [(PLAYLIST, 1), (VIDEOS[1].url, 1)])
def test_a_source_is_recognised(tmp_path: Path, source: str, count: int) -> None:
    tools = video_tools(tmp_path)
    VideoService(tools).summarize_source(source, VideoOptions(), limit=1)
    assert len(tools.source.calls) == count
