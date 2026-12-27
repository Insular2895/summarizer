"""Une vidéo : transcription, synthèse, choix de garder."""

from __future__ import annotations

from src.domains.jobs import VideoStatus
from src.domains.videos.keeping_service import keep_or_delete
from src.domains.videos.subtitle_rules import subtitle_to_text, subtitle_to_timed_text
from src.domains.videos.video_contract import VideoOptions, VideoTools, YouTubeVideo


def summarize_video(tools: VideoTools, video: YouTubeVideo, options: VideoOptions) -> VideoStatus:
    output_path = tools.store.summary_path(video.slug)
    if options.dry_run:
        tools.progress(f"[dry-run] Video: {video.title}")
        tools.progress(f"[dry-run] Output: {output_path}")
        return VideoStatus(video.url, video.title, "dry-run", str(output_path), kept=False)
    if tools.store.exists(output_path) and not options.overwrite:
        return VideoStatus(video.url, video.title, "done", str(output_path), kept=True)
    tools.progress(f"[1/5] Extraction transcript: {video.title}")
    subtitles = tools.source.download_subtitles(video.url, video.slug)
    tools.progress("[2/5] Conversion TXT")
    source = tools.store.read_text(subtitles)
    transcript = subtitle_to_text(source)
    tools.store.save_transcript(video.slug, transcript, subtitle_to_timed_text(source))
    tools.progress("[3/5] Appel Gemini")
    output_path, model_used = tools.summarizer.summarize(
        video.title, video.url, transcript, output_path, summary_focus=options.summary_focus
    )
    tools.progress(f"[4/5] Écriture Markdown: {output_path}")
    kept = keep_or_delete(tools, output_path, video.slug, options)
    if options.export_graphipy and kept:
        tools.progress("[5/5] Export Graphipy")
    if options.delete_cache:
        tools.store.delete_transcript(video.slug)
    return VideoStatus(
        url=video.url,
        title=video.title,
        status="done",
        output_path=str(output_path),
        kept=kept,
        model_used=model_used,
    )
