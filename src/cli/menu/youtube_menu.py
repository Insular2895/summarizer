"""Choisir une vidéo, une playlist ou une liste."""

from __future__ import annotations

from pathlib import Path

from rich.prompt import Confirm, Prompt

from src.cli.menu.launcher import console, run_command


def run_youtube_flow(root: Path) -> None:
    url = Prompt.ask("URL YouTube (vidéo ou playlist)").strip()
    if not url:
        console.print("[yellow]Annulé.[/]")
        return
    command = [str(root / "runyoutube"), url]
    is_playlist = "list=" in url or "/playlist" in url
    if is_playlist and Confirm.ask("Reprendre si la playlist a déjà commencé ?", default=True):
        command.append("--resume")
    run_command(command, root)


def run_youtube_batch(root: Path) -> None:
    url_file = root / "input" / "youtube" / "urls.txt"
    if not url_file.exists():
        console.print("[yellow]input/youtube/urls.txt n'existe pas encore.[/]")
        console.print("Crée ce fichier avec une URL par ligne, puis relance le menu.")
        return
    run_command([str(root / "runyoutube"), "--file", str(url_file)], root)
