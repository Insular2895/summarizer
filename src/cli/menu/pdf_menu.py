"""Choisir un PDF et un mode de lecture."""

from __future__ import annotations

from pathlib import Path

from rich.prompt import Confirm, Prompt
from rich.table import Table

from src.cli.menu.launcher import console, open_folder, run_command


def discover_pdf_files(root_dir: Path) -> list[Path]:
    input_dir = root_dir / "input" / "pdf"
    return sorted(path for path in input_dir.glob("*.pdf") if path.is_file())


def build_pdf_command(
    root_dir: Path,
    pdf_path: Path,
    mode: str,
    overwrite: bool,
    instruction: str | None = None,
) -> list[str]:
    command = [str(root_dir / "runpdf"), str(pdf_path)]
    if mode == "smart":
        command.extend(["--engine", "smart"])
    elif mode == "ocrmypdf":
        command.extend(["--engine", "ocrmypdf"])
    elif mode == "mineru":
        command.extend(["--engine", "mineru"])
    elif mode == "marker":
        command.extend(["--engine", "marker"])
    elif mode == "sample":
        command.extend(["--engine", "smart", "--max-pages", "10"])
    else:
        raise ValueError(f"Unknown PDF mode: {mode}")
    if overwrite:
        command.append("--overwrite")
    if instruction:
        command.extend(["--instruction", instruction])
    return command


def run_pdf_flow(root: Path) -> None:
    pdf_path = choose_pdf(root)
    if pdf_path is None:
        return
    mode = choose_pdf_mode()
    overwrite = Confirm.ask("Écraser l'output s'il existe déjà ?", default=False)
    instruction = Prompt.ask(
        "Consigne optionnelle (Entrée = lecture neutre chapitre par chapitre)",
        default="",
    ).strip()
    run_command(build_pdf_command(root, pdf_path, mode, overwrite, instruction), root)


def choose_pdf(root: Path) -> Path | None:
    pdfs = discover_pdf_files(root)
    if not pdfs:
        manual = _ask_for_a_file(root)
        if manual:
            return _checked(Path(manual).expanduser())
        pdfs = discover_pdf_files(root)
    if not pdfs:
        console.print("[yellow]Toujours aucun PDF. Le job est annulé.[/]")
        return None
    if len(pdfs) == 1:
        console.print(f"PDF détecté : [cyan]{pdfs[0]}[/]")
        return pdfs[0]
    return _choose_in_list(root, pdfs)


def _ask_for_a_file(root: Path) -> str:
    input_dir = root / "input" / "pdf"
    input_dir.mkdir(parents=True, exist_ok=True)
    console.print(
        "[yellow]Aucun PDF trouvé.[/] Dépose ton fichier dans [cyan]input/pdf/[/], "
        "puis appuie sur Entrée."
    )
    open_folder(input_dir)
    answer = Prompt.ask("Chemin direct du PDF (ou Entrée après l'avoir déposé)", default="")
    return answer.strip().strip('"').strip("'")


def _checked(path: Path) -> Path | None:
    if path.is_file() and path.suffix.lower() == ".pdf":
        return path
    console.print(f"[red]PDF introuvable ou extension invalide : {path}[/]")
    return None


def _choose_in_list(root: Path, pdfs: list[Path]) -> Path:
    table = Table(title="PDF détectés")
    table.add_column("#", justify="right")
    table.add_column("Fichier")
    for index, pdf in enumerate(pdfs, start=1):
        table.add_row(str(index), str(pdf.relative_to(root)))
    console.print(table)
    choice = Prompt.ask("Choisir un PDF", choices=[str(i) for i in range(1, len(pdfs) + 1)])
    return pdfs[int(choice) - 1]


def choose_pdf_mode() -> str:
    table = Table(title="Mode PDF")
    table.add_column("#", justify="right")
    table.add_column("Mode")
    table.add_column("Usage")
    modes = [
        ("1", "smart", "choix automatique"),
        ("2", "ocrmypdf", "forcer OCR"),
        ("3", "mineru", "forcer MinerU"),
        ("4", "marker", "forcer Marker"),
        ("5", "sample", "tester les 10 premières pages"),
    ]
    for number, mode, help_text in modes:
        table.add_row(number, mode, help_text)
    console.print(table)
    choice = Prompt.ask("Mode", choices=[number for number, _, _ in modes], default="1")
    return modes[int(choice) - 1][1]
