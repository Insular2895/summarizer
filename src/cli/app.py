"""L'application et ce que toutes les commandes partagent."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import fields
from typing import Any

import typer
from rich.console import Console

app = typer.Typer(no_args_is_help=True)
console = Console()


@contextmanager
def readable_errors() -> Iterator[None]:
    """Une ligne d'erreur et le code 1, plutôt qu'une trace Python."""
    try:
        yield
    except Exception as error:
        console.print(f"[red]Error:[/] {error}")
        raise typer.Exit(1) from error


def chosen_options(context: typer.Context, target: type) -> dict[str, Any]:
    """Les options reçues que `target` connaît. Les autres, comme `--resume`, sont ignorées."""
    names = {field.name for field in fields(target)}
    return {name: value for name, value in context.params.items() if name in names}
