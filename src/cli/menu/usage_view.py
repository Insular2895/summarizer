"""Afficher la consommation."""

from __future__ import annotations

from rich.table import Table

from src.cli.menu.launcher import console
from src.providers.metering import usage_summary


def print_usage_summary() -> None:
    summary = usage_summary()
    table = Table(title="Gemini usage")
    table.add_column("Métrique")
    table.add_column("Valeur", justify="right")
    table.add_row("Requêtes", str(summary.request_count))
    table.add_row("Succès", str(summary.successful_requests))
    table.add_row("Échecs", str(summary.failed_requests))
    table.add_row("Tokens input", str(summary.input_tokens))
    table.add_row("Tokens output", str(summary.output_tokens))
    cost = "non configuré"
    if summary.estimated_cost_usd is not None:
        cost = f"${summary.estimated_cost_usd:.4f}"
    table.add_row("Coût estimé", cost)
    if summary.budget_usd is not None:
        table.add_row("Budget", f"${summary.budget_usd:.2f}")
    if summary.budget_remaining_usd is not None:
        table.add_row("Budget restant", f"${summary.budget_remaining_usd:.4f}")
    console.print(table)

    if not summary.by_model:
        return
    by_model = Table(title="Par modèle")
    by_model.add_column("Modèle")
    by_model.add_column("Requêtes", justify="right")
    by_model.add_column("Input", justify="right")
    by_model.add_column("Output", justify="right")
    by_model.add_column("Coût", justify="right")
    for model, data in sorted(summary.by_model.items()):
        model_cost = data.get("estimated_cost_usd")
        by_model.add_row(
            model,
            str(data["requests"]),
            str(data["input_tokens"]),
            str(data["output_tokens"]),
            "non configuré" if model_cost is None else f"${float(model_cost):.4f}",
        )
    console.print(by_model)
