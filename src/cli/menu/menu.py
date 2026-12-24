"""Le menu interactif."""

from __future__ import annotations

import sys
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
        choice = Prompt.ask(
            "Choix",
            choices=["1", "2", "3", "4", "5", "6", "7", "8"],
            default="1",
        )
        if choice == "1":
            run_pdf_flow(root)
        elif choice == "2":
            run_youtube_flow(root)
        elif choice == "3":
            run_youtube_batch(root)
        elif choice == "4":
            run_command([str(root / "runpdf"), "--engines-status"], root)
        elif choice == "5":
            args = [str(root / "runpdf"), "--setup-engines"]
            if Confirm.ask("Télécharger aussi les modèles MinerU ?", default=False):
                args.append("--download-mineru-models")
            run_command(args, root)
        elif choice == "6":
            run_command([sys.executable, "-m", "src.cli", "cleanup", "--cache"], root)
        elif choice == "7":
            print_usage_summary()
        else:
            console.print("À bientôt.")
            return
        console.print("\n[dim]Job terminé. Retour au menu…[/]\n")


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
