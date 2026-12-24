"""Une vidéo : transcription, synthèse, choix de garder."""

from __future__ import annotations

from pathlib import Path

from src.adapters.youtube_adapter import YouTubeExtractor
from src.config.paths import project_path
from src.domains.jobs.job_contract import VideoStatus
from src.domains.summaries.video_summary_service import VideoSummarizer
from src.domains.videos.video_contract import YouTubeVideo
from src.shared.console import console
from src.storage.export_repository import export_graphipy_ready
from src.storage.retention_repository import safe_delete
from src.storage.transcript_repository import convert_srt_to_text


def run_video(
    url: str,
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    dry_run: bool = False,
    summary_focus: str | None = None,
) -> VideoStatus:
    extractor = YouTubeExtractor(project_path("cache", "transcripts"))
    info = extractor.get_video_info(url)
    return process_video(
        info,
        extractor,
        ask_each=ask_each,
        keep_all=keep_all,
        export_graphipy=export_graphipy,
        delete_cache=delete_cache,
        overwrite=overwrite,
        dry_run=dry_run,
        summary_focus=summary_focus,
    )


def process_video(
    video: YouTubeVideo,
    extractor: YouTubeExtractor,
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    dry_run: bool = False,
    summary_focus: str | None = None,
) -> VideoStatus:
    output_path = project_path("output", "videos", f"{video.slug}.md")
    text_path = project_path("cache", "transcripts", video.slug, f"{video.slug}.txt")
    if dry_run:
        console.print(f"[dry-run] Video: {video.title}")
        console.print(f"[dry-run] Output: {output_path}")
        return VideoStatus(video.url, video.title, "dry-run", str(output_path), kept=False)
    if output_path.exists() and not overwrite:
        return VideoStatus(video.url, video.title, "done", str(output_path), kept=True)
    console.print(f"[1/5] Extraction transcript: {video.title}")
    subtitle_path = extractor.download_subtitles(video.url, video.slug)
    console.print("[2/5] Conversion TXT")
    convert_srt_to_text(subtitle_path, text_path)
    transcript = text_path.read_text(encoding="utf-8")
    console.print("[3/5] Appel Gemini")
    output_path, model_used = VideoSummarizer().summarize(
        video.title,
        video.url,
        transcript,
        output_path,
        summary_focus=summary_focus,
    )
    console.print(f"[4/5] Écriture Markdown: {output_path}")
    kept = keep_all or confirm_keep(output_path, ask_each)
    if not kept:
        safe_delete(output_path)
    if export_graphipy and kept:
        export_graphipy_ready(output_path, video.slug)
        console.print("[5/5] Export Graphipy")
    if delete_cache:
        safe_delete(project_path("cache", "transcripts", video.slug))
    return VideoStatus(
        url=video.url,
        title=video.title,
        status="done",
        output_path=str(output_path),
        kept=kept,
        model_used=model_used,
    )


def confirm_keep(output_path: Path, ask_each: bool) -> bool:
    if not ask_each:
        return True
    return console.input(f"Garder ce résumé ? {output_path} [Y/n] ").strip().lower() not in {
        "n",
        "no",
        "non",
    }
