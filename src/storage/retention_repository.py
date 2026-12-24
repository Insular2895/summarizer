"""Effacer, uniquement dans cache/ et output/."""

from __future__ import annotations

from datetime import datetime, timedelta
from pathlib import Path

from src.config.paths import project_path
from src.storage.files_repository import assert_inside

ALLOWED_DELETE_ROOTS = (project_path("cache"), project_path("output"))


def safe_delete(path: Path, roots: tuple[Path, ...] | None = None) -> None:
    """`roots` : les dossiers `cache/` et `output/` d'un autre espace de travail."""
    resolved = path.resolve()
    allowed = ALLOWED_DELETE_ROOTS if roots is None else roots
    if not any(_is_inside(resolved, root.resolve()) for root in allowed):
        raise ValueError(f"Refusing to delete outside cache/ or output/: {resolved}")
    if resolved.is_dir():
        for child in resolved.iterdir():
            safe_delete(child, roots)
        resolved.rmdir()
    elif resolved.exists():
        resolved.unlink()


def cleanup_cache(dry_run: bool = False, keep: tuple[Path, ...] = ()) -> list[Path]:
    """`keep` : le journal des dépenses. L'effacer remettrait le budget du mois à zéro."""
    return _delete_children(project_path("cache"), dry_run, tuple(path.resolve() for path in keep))


def cleanup_outputs_older_than(days: int, dry_run: bool = False) -> list[Path]:
    cutoff = datetime.now().timestamp() - timedelta(days=days).total_seconds()
    output = project_path("output")
    targets = [
        path
        for path in output.rglob("*")
        if path.is_file() and path.name != ".gitkeep" and path.stat().st_mtime < cutoff
    ]
    if not dry_run:
        for target in targets:
            safe_delete(assert_inside(target, output))
    return targets


def cleanup_all_temp(dry_run: bool = False, keep: tuple[Path, ...] = ()) -> list[Path]:
    return cleanup_cache(dry_run=dry_run, keep=keep)


def _delete_children(root: Path, dry_run: bool, keep: tuple[Path, ...]) -> list[Path]:
    targets: list[Path] = []
    for path in sorted(root.iterdir()) if root.exists() else []:
        if path.resolve() in keep:
            continue
        if any(_is_inside(kept, path.resolve()) for kept in keep):
            targets += _delete_children(path, dry_run, keep)
            continue
        targets.append(path)
        if not dry_run:
            safe_delete(assert_inside(path, root))
    return targets


def _is_inside(path: Path, root: Path) -> bool:
    return path == root or root in path.parents
