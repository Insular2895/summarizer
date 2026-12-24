"""Une playlist ou une liste, vidéo par vidéo, avec reprise."""

from __future__ import annotations

from pathlib import Path

from src.adapters.youtube_adapter import YouTubeExtractor
from src.config.paths import project_path
from src.domains.jobs.job_contract import JobManifest, VideoStatus
from src.domains.videos.transcript_folder_service import run_local_playlist_dir
from src.domains.videos.video_service import process_video, run_video
from src.shared.console import console
from src.storage.job_repository import manifest_path_for_playlist


def run_video_batch(file_path: Path, **kwargs: object) -> JobManifest:
    urls = [
        line.strip()
        for line in file_path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    manifest = JobManifest(playlist_title=file_path.stem)
    extractor = YouTubeExtractor(project_path("cache", "transcripts"))
    manifest_path = manifest_path_for_playlist(file_path.stem)
    for url in urls:
        try:
            info = extractor.get_video_info(url)
            status = process_video(info, extractor, **kwargs)
        except Exception as exc:
            status = VideoStatus(url=url, status="failed", error=str(exc))
        manifest.upsert_video(status)
        manifest.save(manifest_path)
    return manifest


def run_playlist(
    url: str,
    resume: bool = False,
    limit: int | None = None,
    **kwargs: object,
) -> JobManifest:
    extractor = YouTubeExtractor(project_path("cache", "transcripts"))
    title, videos = extractor.list_playlist(url)
    if limit is not None:
        videos = videos[:limit]
    manifest_path = manifest_path_for_playlist(f"playlist-{title}")
    manifest = JobManifest.load_or_create(manifest_path, title) if resume else JobManifest(title)
    for video in videos:
        existing = manifest.get(video.url)
        if resume and existing and existing.status == "done":
            console.print(f"[cyan]Skip already done:[/] {video.title}")
            continue
        try:
            status = process_video(video, extractor, **kwargs)
        except Exception as exc:
            status = VideoStatus(url=video.url, title=video.title, status="failed", error=str(exc))
            console.print(f"[red]Failed:[/] {video.title} - {exc}")
        manifest.upsert_video(status)
        manifest.save(manifest_path)
    return manifest


def run_youtube_source(
    source: str,
    ask_each: bool = False,
    keep_all: bool = True,
    export_graphipy: bool = True,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    limit: int | None = None,
    summary_focus: str | None = None,
) -> JobManifest | VideoStatus:
    path = Path(source).expanduser()
    if path.exists() and path.is_dir():
        return run_local_playlist_dir(
            path,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            limit=limit,
            summary_focus=summary_focus,
        )
    if "playlist" in source or "list=" in source:
        return run_playlist(
            source,
            resume=resume,
            limit=limit,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            summary_focus=summary_focus,
        )
    return run_video(
        source,
        ask_each=ask_each,
        keep_all=keep_all,
        export_graphipy=export_graphipy,
        delete_cache=delete_cache,
        overwrite=overwrite,
        dry_run=dry_run,
        summary_focus=summary_focus,
    )
