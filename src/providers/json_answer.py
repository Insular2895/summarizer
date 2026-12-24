"""Lire l'objet JSON d'une réponse, même entourée d'un bloc de code Markdown."""

from __future__ import annotations

import json
from typing import Any


def parse_json_object(text: str) -> dict[str, Any]:
    """Lève ValueError : chaque fournisseur la traduit dans ses mots."""
    candidate = text.strip()
    if candidate.startswith("```"):
        candidate = candidate.removeprefix("```json").removeprefix("```")
        candidate = candidate.removesuffix("```").strip()
    value = json.loads(candidate)
    if not isinstance(value, dict):
        raise ValueError("the JSON response must be an object")
    return value
