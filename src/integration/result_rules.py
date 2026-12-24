"""La réponse à un programme hôte, au format `RunResult` de Shell."""

from __future__ import annotations

from collections import Counter
from collections.abc import Mapping
from typing import Any

Result = dict[str, Any]
STATUS_LABELS = {
    "machine_verified_with_visual_check": "Vérifié sur l'image",
    "human_verified": "Vérifié par une personne",
    "needs_visual_review": "À revoir sur l'image",
    "human_review_required": "À revoir par une personne",
    "blocked": "Bloqué : valeurs contradictoires",
    "image_only": "Image, sans donnée chiffrée",
}


def document_result(
    summary: str, sidecar: Mapping[str, Any] | None, files: list[str], cost_usd: float
) -> Result:
    blocks: list[Result] = [{"type": "text", "title": "Synthèse", "content": summary}]
    if sidecar is not None:
        blocks.append(_evidence(sidecar.get("elements", [])))
    return {
        "status": "success",
        "blocks": blocks,
        "metadata": {"files": files, "costMicros": micros(cost_usd)},
    }


def failed_result(code: str, cost_usd: float = 0, files: list[str] | None = None) -> Result:
    """Un code court : le détail reste dans le journal, il peut contenir l'entrée du client."""
    metadata = {"files": files or [], "costMicros": micros(cost_usd)}
    return {"status": "error", "blocks": [], "error": code, "metadata": metadata}


def micros(cost_usd: float) -> int:
    """Arrondi au-dessus : le coût annoncé n'est jamais inférieur au coût réel."""
    return -int(-round(cost_usd * 1_000_000, 6) // 1)


def _evidence(elements: list[Mapping[str, Any]]) -> Result:
    """Une ligne par preuve, avec sa page et son statut."""
    counts = Counter(str(element.get("status")) for element in elements)
    rows = [
        [
            element.get("page", {}).get("pdf_page_number"),
            element.get("element_type"),
            element.get("table_number") or element.get("figure_number"),
            STATUS_LABELS.get(str(element.get("status")), "À revoir"),
            element.get("element_id"),
        ]
        for element in elements
    ]
    title = f"Preuves ({len(elements)}, dont {counts['blocked']} bloquées)"
    columns = ["Page", "Type", "Numéro", "Statut", "Identifiant"]
    return {"type": "table", "title": title, "columns": columns, "rows": rows}
