"""Nettoyage, consommation et menu."""

from __future__ import annotations

import typer

from src.cli.app import app, console
from src.cli.menu.menu import run_interactive_menu
from src.providers.metering import usage_repository, usage_summary
from src.storage.retention_repository import (
    cleanup_all_temp,
    cleanup_cache,
    cleanup_outputs_older_than,
)


@app.command()
def cleanup(
    cache: bool = False,
    outputs: bool = False,
    older_than: int = 7,
    all_temp: bool = False,
    dry_run: bool = False,
) -> None:
    if cache:
        targets = cleanup_cache(dry_run=dry_run, keep=(usage_repository().path,))
    elif outputs:
        confirm = console.input(f"Supprimer les outputs de plus de {older_than} jours ? [y/N] ")
        if confirm.strip().lower() not in {"y", "yes", "oui"}:
            console.print("Cancelled")
            return
        targets = cleanup_outputs_older_than(older_than, dry_run=dry_run)
    elif all_temp:
        targets = cleanup_all_temp(dry_run=dry_run, keep=(usage_repository().path,))
    else:
        raise typer.BadParameter("Use --cache, --outputs or --all-temp.")
    console.print(f"Targets: {len(targets)}")


@app.command()
def usage() -> None:
    summary = usage_summary()
    console.print(
        {
            "requests": summary.request_count,
            "success": summary.successful_requests,
            "failed": summary.failed_requests,
            "input_tokens": summary.input_tokens,
            "output_tokens": summary.output_tokens,
            "estimated_cost_usd": summary.estimated_cost_usd,
            "budget_usd": summary.budget_usd,
            "budget_remaining_usd": summary.budget_remaining_usd,
            "by_model": summary.by_model,
        }
    )


@app.command()
def menu() -> None:
    run_interactive_menu()
