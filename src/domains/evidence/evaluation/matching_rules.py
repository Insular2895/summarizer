"""Retrouver l'élément dont parle une référence."""

from __future__ import annotations

from typing import Any


def best_matching_element(
    elements: list[dict[str, Any]], case: dict[str, Any]
) -> dict[str, Any] | None:
    matcher = case.get("element_match", {})
    page_number = int(case.get("pdf_page_number", 0))
    candidates = [
        element
        for element in elements
        if int(element.get("page", {}).get("pdf_page_number", 0)) == page_number
    ]
    element_id = matcher.get("element_id")
    if element_id:
        exact = [element for element in candidates if element.get("element_id") == element_id]
        if exact:
            candidates = exact
    element_type = matcher.get("element_type")
    if element_type:
        candidates = [
            element for element in candidates if element.get("element_type") == element_type
        ]
    figure_number = matcher.get("figure_number")
    if figure_number:
        candidates = [
            element for element in candidates if element.get("figure_number") == figure_number
        ]
    table_number = matcher.get("table_number")
    if table_number:
        candidates = [
            element for element in candidates if element.get("table_number") == table_number
        ]
    required_text = str(matcher.get("raw_text_contains", "")).casefold()
    if required_text:
        candidates = [
            element
            for element in candidates
            if required_text in str(element.get("raw_text", "")).casefold()
        ]
    return candidates[0] if candidates else None
