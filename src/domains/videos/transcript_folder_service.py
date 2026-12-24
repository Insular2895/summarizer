"""Un dossier de transcriptions déjà téléchargées."""

from __future__ import annotations

from pathlib import Path

from src.domains.jobs import JobManifest, VideoStatus
from src.domains.videos.keeping_service import keep_or_delete
from src.domains.videos.video_contract import VideoOptions, VideoTools
from src.shared.slug_rules import safe_slug


def summarize_transcripts(
    tools: VideoTools, folder: Path, options: VideoOptions, limit: int | None = None
) -> JobManifest:
    """Un transcript en échec est noté ; les suivants continuent."""
    playlist = safe_slug(folder.name, "playlist")
    job = f"playlist-{playlist}"
    manifest = tools.jobs.load(job, folder.name)
    for transcript in _transcripts(folder)[:limit]:
        title = transcript.stem.removesuffix(".en")
        try:
            status = _summarize_one(tools, transcript, title, playlist, options)
        except Exception as error:
            status = VideoStatus(str(transcript), title, "failed", error=str(error))
            tools.progress(f"[red]Failed:[/] {title} - {error}")
        manifest.upsert_video(status)
        tools.jobs.save(job, manifest)
    return manifest


def _transcripts(folder: Path) -> list[Path]:
    """`-orig.txt` double une transcription ; le journal de yt-dlp n'en est pas une."""
    return [
        path
        for path in sorted(folder.glob("*.txt"))
        if not path.name.endswith("-orig.txt") and path.name != "yt-dlp.log"
    ]


def _summarize_one(
    tools: VideoTools, transcript: Path, title: str, playlist: str, options: VideoOptions
) -> VideoStatus:
    slug = safe_slug(f"{playlist}-{title}", "video")
    source = str(transcript)
    output_path = tools.store.summary_path(slug, playlist)
    if options.dry_run:
        tools.progress(f"[dry-run] Local transcript: {transcript}")
        tools.progress(f"[dry-run] Output: {output_path}")
        return VideoStatus(source, title, "dry-run", str(output_path), kept=False)
    if tools.store.exists(output_path) and not options.overwrite:
        return VideoStatus(source, title, "done", str(output_path), kept=True)
    tools.progress(f"[1/3] Lecture transcript local: {title}")
    text = tools.store.read_text(transcript)
    tools.progress("[2/3] Appel Gemini")
    output_path, model_used = tools.summarizer.summarize(
        title, source, text, output_path, summary_focus=options.summary_focus
    )
    kept = keep_or_delete(tools, output_path, slug, options)
    if options.export_graphipy and kept:
        tools.progress("[3/3] Export Graphipy")
    if options.delete_cache:
        tools.progress("No transcript cache to delete for local legacy playlist.")
    return VideoStatus(source, title, "done", str(output_path), kept, model_used=model_used)
