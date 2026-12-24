from pathlib import Path

from src.domains.jobs import JobManifest, VideoStatus
from src.storage.job_repository import JobRepository


def test_manifest_marks_success_and_failure(tmp_path: Path) -> None:
    manifest = JobManifest("playlist")
    manifest.upsert_video(VideoStatus(url="a", title="A", status="done", kept=True))
    manifest.upsert_video(VideoStatus(url="b", title="B", status="failed", error="No subtitles"))
    jobs = JobRepository(tmp_path)

    jobs.save("playlist", manifest)
    loaded = jobs.load("playlist", "playlist")

    assert loaded.get("a").status == "done"  # type: ignore[union-attr]
    assert loaded.get("b").error == "No subtitles"  # type: ignore[union-attr]
