"""Retrouver l'élément dont parle une référence."""

from __future__ import annotations

from typing import Any

Element = dict[str, Any]


def best_matching_element(elements: list[Element], case: dict[str, Any]) -> Element | None:
    matcher = case.get("element_match", {})
    page = int(case.get("pdf_page_number", 0))
    candidates = [
        element
        for element in elements
        if int(element.get("page", {}).get("pdf_page_number", 0)) == page
    ]
    # L'identifiant peut changer d'une version à l'autre : il départage, il n'exclut pas.
    candidates = _equal(candidates, "element_id", matcher.get("element_id")) or candidates
    for field in ("element_type", "figure_number", "table_number"):
        candidates = _equal(candidates, field, matcher.get(field))
    required = str(matcher.get("raw_text_contains", "")).casefold()
    found = (item for item in candidates if required in str(item.get("raw_text", "")).casefold())
    return next(found, None)


def _equal(elements: list[Element], field: str, expected: Any) -> list[Element]:
    """Sans valeur attendue, rien n'est filtré."""
    return [item for item in elements if item.get(field) == expected] if expected else elements
