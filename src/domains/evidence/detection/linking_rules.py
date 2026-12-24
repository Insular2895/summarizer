"""Une figure dont la légende est sur la page précédente."""

from __future__ import annotations

from src.domains.evidence.evidence_contract import DetectedElement, ElementType


def link_cross_page_context(
    previous_elements: list[DetectedElement],
    current_elements: list[DetectedElement],
) -> None:
    """Flag likely figure/caption splits without merging their evidence.

    A link is intentionally only a context hint.  It never copies numeric data
    or promotes either page to a verified extraction.
    """
    previous_numbered = [
        element
        for element in previous_elements
        if element.figure_number
        and element.element_type
        in {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}
    ]
    if not previous_numbered:
        return
    for element in current_elements:
        if (
            element.element_type
            in {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}
            and element.figure_number is None
            and "page_has_too_little_extractable_text" in element.alerts
        ):
            source = previous_numbered[-1]
            element.alerts.append("figure_caption_on_previous_page")
            element.extraction_candidate["previous_page_caption_element_id"] = source.element_id
