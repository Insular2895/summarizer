"""Commandes vidéo et playlist. Les options portent le nom des champs de `VideoOptions`."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

import typer

from src.cli.app import app, chosen_options, console, readable_errors
from src.composition import video_service
from src.domains.jobs import JobManifest, manifest_summary
from src.domains.videos import VideoOptions, VideoService


@app.command()
def video(
    context: typer.Context,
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
    with readable_errors():
        result = _service().summarize_url(url, _options(context, focus))
    console.print(result)


@app.command("run-youtube")
def run_youtube(
    context: typer.Context,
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
    with readable_errors():
        result = _service().summarize_source(
            source, _options(context, focus), resume=resume, limit=limit
        )
    console.print(manifest_summary(result) if isinstance(result, JobManifest) else result)


@app.command("video-batch")
def video_batch(
    context: typer.Context,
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
    with readable_errors():
        result = _service().summarize_list(file, _options(context, focus))
    console.print(manifest_summary(result))


@app.command()
def playlist(
    context: typer.Context,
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
    with readable_errors():
        result = _service().summarize_playlist(
            url, _options(context, focus), resume=resume, limit=limit
        )
    console.print(manifest_summary(result))


def _service() -> VideoService:
    return video_service(console.print, console.input)


def _options(context: typer.Context, focus: str) -> VideoOptions:
    return VideoOptions(summary_focus=focus, **chosen_options(context, VideoOptions))
