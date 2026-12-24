"""Un dossier de transcriptions déjà téléchargées."""

from __future__ import annotations

from pathlib import Path

from src.config.paths import project_path
from src.domains.jobs.job_contract import JobManifest, VideoStatus
from src.domains.summaries.video_summary_service import VideoSummarizer
from src.domains.videos.video_service import confirm_keep
from src.shared.console import console
from src.shared.slug_rules import safe_slug
from src.storage.export_repository import export_graphipy_ready
from src.storage.job_repository import manifest_path_for_playlist
from src.storage.retention_repository import safe_delete


def run_local_playlist_dir(
    directory: Path,
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    dry_run: bool = False,
    limit: int | None = None,
    summary_focus: str | None = None,
) -> JobManifest:
    playlist_slug = safe_slug(directory.name, "playlist")
    manifest_path = manifest_path_for_playlist(f"playlist-{playlist_slug}")
    manifest = JobManifest.load_or_create(manifest_path, directory.name)
    transcript_files = [
        path
        for path in sorted(directory.glob("*.txt"))
        if not path.name.endswith("-orig.txt") and path.name != "yt-dlp.log"
    ]
    if limit is not None:
        transcript_files = transcript_files[:limit]
    for transcript_path in transcript_files:
        title = transcript_path.stem.removesuffix(".en")
        slug = safe_slug(f"{playlist_slug}-{title}", "video")
        output_path = project_path("output", "videos", playlist_slug, f"{slug}.md")
        try:
            if dry_run:
                console.print(f"[dry-run] Local transcript: {transcript_path}")
                console.print(f"[dry-run] Output: {output_path}")
                status = VideoStatus(
                    url=str(transcript_path),
                    title=title,
                    status="dry-run",
                    output_path=str(output_path),
                    kept=False,
                )
            elif output_path.exists() and not overwrite:
                status = VideoStatus(
                    url=str(transcript_path),
                    title=title,
                    status="done",
                    output_path=str(output_path),
                    kept=True,
                )
            else:
                console.print(f"[1/3] Lecture transcript local: {title}")
                transcript = transcript_path.read_text(encoding="utf-8", errors="ignore")
                console.print("[2/3] Appel Gemini")
                output_path, model_used = VideoSummarizer().summarize(
                    title,
                    str(transcript_path),
                    transcript,
                    output_path,
                    summary_focus=summary_focus,
                )
                kept = keep_all or confirm_keep(output_path, ask_each)
                if not kept:
                    safe_delete(output_path)
                if export_graphipy and kept:
                    export_graphipy_ready(output_path, slug)
                    console.print("[3/3] Export Graphipy")
                if delete_cache:
                    console.print("No transcript cache to delete for local legacy playlist.")
                status = VideoStatus(
                    url=str(transcript_path),
                    title=title,
                    status="done",
                    output_path=str(output_path),
                    kept=kept,
                    model_used=model_used,
                )
        except Exception as exc:
            status = VideoStatus(
                url=str(transcript_path),
                title=title,
                status="failed",
                error=str(exc),
            )
            console.print(f"[red]Failed:[/] {title} - {exc}")
        manifest.upsert_video(status)
        manifest.save(manifest_path)
    return manifest
