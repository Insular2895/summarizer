"""Lancer une commande ou ouvrir un dossier."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from rich.console import Console

console = Console()


def open_folder(path: Path) -> None:
    try:
        if sys.platform == "darwin":
            subprocess.run(["open", str(path)], check=False)
        elif sys.platform.startswith("linux"):
            subprocess.run(["xdg-open", str(path)], check=False)
        elif sys.platform == "win32":
            subprocess.run(["explorer", str(path)], check=False)
    except OSError:
        console.print("[dim]Ouvre manuellement le dossier input/pdf/.[/]")


def run_command(command: list[str], root: Path) -> None:
    console.print(f"[dim]$ {' '.join(command)}[/]")
    subprocess.run(command, cwd=root, check=False)
