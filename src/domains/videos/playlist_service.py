"""Une playlist ou une liste, vidéo par vidéo, avec reprise."""

from __future__ import annotations

from pathlib import Path

from src.domains.jobs import JobManifest, VideoStatus
from src.domains.videos.transcript_folder_service import summarize_transcripts
from src.domains.videos.video_contract import VideoOptions, VideoTools, YouTubeVideo
from src.domains.videos.video_service import summarize_video


class VideoService:
    def __init__(self, tools: VideoTools) -> None:
        self.tools = tools

    def summarize_url(self, url: str, options: VideoOptions) -> VideoStatus:
        return summarize_video(self.tools, self.tools.source.get_video_info(url), options)

    def summarize_list(self, file_path: Path, options: VideoOptions) -> JobManifest:
        """Une URL par ligne ; une ligne qui commence par # est ignorée."""
        lines = [line.strip() for line in file_path.read_text(encoding="utf-8").splitlines()]
        manifest = JobManifest(playlist_title=file_path.stem)
        for url in (line for line in lines if line and not line.startswith("#")):
            try:
                status = self.summarize_url(url, options)
            except Exception as error:
                status = VideoStatus(url=url, status="failed", error=str(error))
            manifest.upsert_video(status)
            self.tools.jobs.save(file_path.stem, manifest)
        return manifest

    def summarize_playlist(
        self, url: str, options: VideoOptions, *, resume: bool = False, limit: int | None = None
    ) -> JobManifest:
        title, videos = self.tools.source.list_playlist(url)
        job = f"playlist-{title}"
        manifest = self.tools.jobs.load(job, title) if resume else JobManifest(title)
        for video in videos[:limit]:
            if resume and _is_done(manifest, video):
                self.tools.progress(f"[cyan]Skip already done:[/] {video.title}")
                continue
            manifest.upsert_video(self._safely(video, options))
            self.tools.jobs.save(job, manifest)
        return manifest

    def summarize_source(
        self, source: str, options: VideoOptions, *, resume: bool = False, limit: int | None = None
    ) -> JobManifest | VideoStatus:
        """Un dossier local, une playlist ou une vidéo : reconnu d'après ce qui est donné."""
        folder = Path(source).expanduser()
        if folder.is_dir():
            return summarize_transcripts(self.tools, folder, options, limit)
        if "playlist" in source or "list=" in source:
            return self.summarize_playlist(source, options, resume=resume, limit=limit)
        return self.summarize_url(source, options)

    def _safely(self, video: YouTubeVideo, options: VideoOptions) -> VideoStatus:
        """Une vidéo en échec est notée ; la playlist continue."""
        try:
            return summarize_video(self.tools, video, options)
        except Exception as error:
            self.tools.progress(f"[red]Failed:[/] {video.title} - {error}")
            return VideoStatus(video.url, video.title, "failed", error=str(error))


def _is_done(manifest: JobManifest, video: YouTubeVideo) -> bool:
    existing = manifest.get(video.url)
    return existing is not None and existing.status == "done"
