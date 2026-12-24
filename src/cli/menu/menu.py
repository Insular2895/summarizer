"""Le menu interactif."""

from __future__ import annotations

import sys
from collections.abc import Callable
from pathlib import Path

from rich.panel import Panel
from rich.prompt import Confirm, Prompt

from src.cli.menu.launcher import console, run_command
from src.cli.menu.pdf_menu import run_pdf_flow
from src.cli.menu.usage_view import print_usage_summary
from src.cli.menu.youtube_menu import run_youtube_batch, run_youtube_flow
from src.config.paths import project_path


def run_interactive_menu(root_dir: Path | None = None) -> None:
    root = root_dir or project_path()
    while True:
        _print_header()
        choice = Prompt.ask("Choix", choices=[*ACTIONS, QUIT], default="1")
        if choice == QUIT:
            console.print("À bientôt.")
            return
        ACTIONS[choice](root)
        console.print("\n[dim]Job terminé. Retour au menu…[/]\n")


def _show_engines(root: Path) -> None:
    run_command([str(root / "runpdf"), "--engines-status"], root)


def _install_engines(root: Path) -> None:
    args = [str(root / "runpdf"), "--setup-engines"]
    if Confirm.ask("Télécharger aussi les modèles MinerU ?", default=False):
        args.append("--download-mineru-models")
    run_command(args, root)


def _clean_cache(root: Path) -> None:
    run_command([sys.executable, "-m", "src.cli", "cleanup", "--cache"], root)


QUIT = "8"
ACTIONS: dict[str, Callable[[Path], None]] = {
    "1": run_pdf_flow,
    "2": run_youtube_flow,
    "3": run_youtube_batch,
    "4": _show_engines,
    "5": _install_engines,
    "6": _clean_cache,
    "7": lambda _root: print_usage_summary(),
}


def _print_header() -> None:
    console.print(
        Panel.fit(
            "\n".join(
                [
                    "[bold]Summarizer[/]",
                    "1. Résumer un PDF",
                    "2. Résumer une vidéo ou une playlist YouTube",
                    "3. Lancer plusieurs URLs depuis input/youtube/urls.txt",
                    "4. Vérifier les moteurs PDF",
                    "5. Installer le pack PDF recommandé",
                    "6. Nettoyer le cache",
                    "7. Voir l'usage Gemini",
                    "8. Quitter",
                ]
            ),
            border_style="cyan",
        )
    )
