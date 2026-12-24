"""Commandes vidéo et playlist."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.cli.app import app, console, fail
from src.domains.jobs.job_contract import manifest_summary
from src.domains.videos.playlist_service import run_playlist, run_video_batch, run_youtube_source
from src.domains.videos.video_service import run_video


@app.command()
def video(
    url: Annotated[str, typer.Option("--url")],
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    focus: str = "",
) -> None:
    _ = resume
    try:
        status = run_video(
            url,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            summary_focus=focus,
        )
    except Exception as exc:
        fail(exc)
    console.print(status)


@app.command("run-youtube")
def run_youtube(
    source: Annotated[
        str,
        typer.Argument(help="YouTube video URL, playlist URL, or local legacy playlist directory."),
    ],
    ask_each: bool = False,
    keep_all: bool = True,
    export_graphipy: bool = True,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    limit: int | None = None,
    focus: str = "",
) -> None:
    try:
        result = run_youtube_source(
            source,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            resume=resume,
            dry_run=dry_run,
            limit=limit,
            summary_focus=focus,
        )
    except Exception as exc:
        fail(exc)
    if hasattr(result, "videos"):
        console.print(manifest_summary(result))  # type: ignore[arg-type]
    else:
        console.print(result)


@app.command("video-batch")
def video_batch(
    file: Annotated[Path, typer.Option("--file")],
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    focus: str = "",
) -> None:
    _ = resume
    try:
        manifest = run_video_batch(
            file,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            summary_focus=focus,
        )
    except Exception as exc:
        fail(exc)
    console.print(manifest_summary(manifest))


@app.command()
def playlist(
    url: Annotated[str, typer.Option("--url")],
    ask_each: bool = False,
    keep_all: bool = False,
    export_graphipy: bool = False,
    delete_cache: bool = False,
    overwrite: bool = False,
    resume: bool = False,
    dry_run: bool = False,
    limit: int | None = None,
    focus: str = "",
) -> None:
    try:
        manifest = run_playlist(
            url,
            resume=resume,
            limit=limit,
            ask_each=ask_each,
            keep_all=keep_all,
            export_graphipy=export_graphipy,
            delete_cache=delete_cache,
            overwrite=overwrite,
            dry_run=dry_run,
            summary_focus=focus,
        )
    except Exception as exc:
        fail(exc)
    console.print(manifest_summary(manifest))
