"""Une même figure ne donne qu'une preuve."""

from __future__ import annotations

from collections import Counter

from src.domains.evidence.detection.region_rules import overlap_ratio
from src.domains.evidence.evidence_contract import DetectedElement, ElementType


def deduplicate(elements: list[DetectedElement]) -> list[DetectedElement]:
    numbered_regions = [
        element
        for element in elements
        if element.table_number is not None or element.figure_number is not None
    ]
    seen: set[tuple[str, int, int, int, int]] = set()
    result: list[DetectedElement] = []
    for element in elements:
        if element not in numbered_regions and any(
            _same_visual_family(element, region)
            and overlap_ratio(element.bbox, region.bbox) >= 0.70
            for region in numbered_regions
        ):
            continue
        key = (
            element.element_type.value,
            round(element.bbox.x0),
            round(element.bbox.y0),
            round(element.bbox.x1),
            round(element.bbox.y1),
        )
        if key not in seen:
            seen.add(key)
            result.append(element)
    # Printed documents sometimes mention a figure again in body text on the
    # same page. Those mentions may produce the same semantic identifier as the
    # actual caption. Evidence directories must never overwrite each other, so
    # keep both candidates but assign a deterministic suffix and flag them.
    occurrences: Counter[str] = Counter()
    for element in result:
        occurrences[element.element_id] += 1
        occurrence = occurrences[element.element_id]
        if occurrence > 1:
            element.alerts.append("duplicate_number_on_page")
            element.element_id = f"{element.element_id}-candidate-{occurrence:02d}"
    return result


def _same_visual_family(first: DetectedElement, second: DetectedElement) -> bool:
    figure_types = {
        ElementType.FIGURE,
        ElementType.CHART,
        ElementType.PAYOFF_DIAGRAM,
    }
    return (
        first.element_type == second.element_type == ElementType.TABLE
        or first.element_type in figure_types
        and second.element_type in figure_types
    )
