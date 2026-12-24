"""Les frontières du moteur. Ce test suffit à les garder, même sans accès au socle privé."""

from __future__ import annotations

import ast
from collections.abc import Iterator
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "src"
OUTSIDE = ("src.adapters", "src.providers", "src.storage", "src.cli", "src.composition")


def _imports() -> Iterator[tuple[str, str]]:
    """Chaque fichier, avec chaque module du projet qu'il importe."""
    for path in SOURCE.rglob("*.py"):
        name = ".".join(("src", *path.relative_to(SOURCE).with_suffix("").parts))
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.ImportFrom) and (node.module or "").startswith("src"):
                yield name, str(node.module)


def _domain(module: str) -> str | None:
    parts = module.split(".")
    return parts[2] if parts[1:2] == ["domains"] and len(parts) > 2 else None


def test_domains_never_reach_the_machine_or_a_provider() -> None:
    wrong = [pair for pair in _imports() if _domain(pair[0]) and pair[1].startswith(OUTSIDE)]
    assert wrong == []


def test_a_domain_is_entered_by_its_front_door() -> None:
    wrong = [
        (source, target)
        for source, target in _imports()
        if _domain(target) and _domain(source) != _domain(target) and target.count(".") > 2
    ]
    assert wrong == []


def test_only_the_entry_points_know_the_composition() -> None:
    users = {source for source, target in _imports() if target == "src.composition"}
    assert all(user.startswith(("src.cli.", "src.integration.")) for user in users)


def test_domains_do_not_depend_on_each_other_in_a_circle() -> None:
    edges: dict[str, set[str]] = {}
    for source, target in _imports():
        first, second = _domain(source), _domain(target)
        if first and second and first != second:
            edges.setdefault(first, set()).add(second)
    while leaves := [name for name in edges if not edges[name] & edges.keys()]:
        for name in leaves:
            del edges[name]
    assert edges == {}
