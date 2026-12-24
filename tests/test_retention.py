"""Rien n'est effacé hors de cache/ et output/, et le journal des dépenses reste."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from src.config import paths
from src.storage import retention_repository as retention


@pytest.fixture
def project(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setattr(paths, "PROJECT_ROOT", tmp_path)
    allowed = (tmp_path / "cache", tmp_path / "output")
    monkeypatch.setattr(retention, "ALLOWED_DELETE_ROOTS", allowed)
    for name in ("cache/jobs/usage.jsonl", "cache/jobs/p.json", "cache/pdf_md/a/a.md"):
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / name).write_text("x", encoding="utf-8")
    for name in ("vieux.md", "neuf.md", ".gitkeep"):
        (tmp_path / "output").mkdir(exist_ok=True)
        (tmp_path / "output" / name).write_text("x", encoding="utf-8")
    os.utime(tmp_path / "output/vieux.md", (0, 0))
    os.utime(tmp_path / "output/.gitkeep", (0, 0))
    return tmp_path


def _files(root: Path) -> set[str]:
    return {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}


def test_safe_delete_refuses_outside_project(tmp_path: Path) -> None:
    target = tmp_path / "outside.txt"
    target.write_text("danger", encoding="utf-8")

    with pytest.raises(ValueError):
        retention.safe_delete(target)

    assert target.exists()


def test_a_link_towards_the_outside_is_refused(project: Path) -> None:
    outside = project / "input"
    outside.mkdir()
    (outside / "livre.pdf").write_text("source", encoding="utf-8")
    (project / "cache" / "lien").symlink_to(outside)
    with pytest.raises(ValueError):
        retention.cleanup_cache()
    assert (outside / "livre.pdf").exists()


def test_the_cache_is_emptied_except_the_spending_log(project: Path) -> None:
    log = project / "cache/jobs/usage.jsonl"
    announced = retention.cleanup_cache(dry_run=True, keep=(log,))
    assert "cache/pdf_md/a/a.md" in _files(project)
    removed = retention.cleanup_all_temp(keep=(log,))
    assert removed == announced
    assert {name for name in _files(project) if name[:5] == "cache"} == {"cache/jobs/usage.jsonl"}


def test_only_old_results_are_removed(project: Path) -> None:
    assert len(retention.cleanup_outputs_older_than(7, dry_run=True)) == 1
    retention.cleanup_outputs_older_than(7)
    assert {name for name in _files(project) if name[:6] == "output"} == {
        "output/.gitkeep",
        "output/neuf.md",
    }
