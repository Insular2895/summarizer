"""Une même figure ne donne qu'une preuve, et aucune preuve n'en écrase une autre."""

from __future__ import annotations

from collections import Counter

from src.domains.evidence.detection.element_rules import VISUAL_TYPES
from src.domains.evidence.detection.region_rules import overlap_ratio
from src.domains.evidence.evidence_contract import DetectedElement, ElementType


def deduplicate(elements: list[DetectedElement]) -> list[DetectedElement]:
    numbered = [element for element in elements if _is_numbered(element)]
    seen: set[tuple[str, int, int, int, int]] = set()
    result: list[DetectedElement] = []
    for element in elements:
        key = _place(element)
        if key in seen or _inside_a_numbered_region(element, numbered):
            continue
        seen.add(key)
        result.append(element)
    _separate_same_identifiers(result)
    return result


def _is_numbered(element: DetectedElement) -> bool:
    return element.table_number is not None or element.figure_number is not None


def _inside_a_numbered_region(element: DetectedElement, numbered: list[DetectedElement]) -> bool:
    return element not in numbered and any(
        _same_visual_family(element, region) and overlap_ratio(element.bbox, region.bbox) >= 0.70
        for region in numbered
    )


def _place(element: DetectedElement) -> tuple[str, int, int, int, int]:
    box = element.bbox
    return (element.element_type.value, round(box.x0), round(box.y0), round(box.x1), round(box.y1))


def _separate_same_identifiers(elements: list[DetectedElement]) -> None:
    # Printed documents sometimes mention a figure again in body text on the
    # same page. Those mentions may produce the same semantic identifier as the
    # actual caption. Evidence directories must never overwrite each other, so
    # keep both candidates but assign a deterministic suffix and flag them.
    occurrences: Counter[str] = Counter()
    for element in elements:
        occurrences[element.element_id] += 1
        occurrence = occurrences[element.element_id]
        if occurrence > 1:
            element.alerts.append("duplicate_number_on_page")
            element.element_id = f"{element.element_id}-candidate-{occurrence:02d}"


def _same_visual_family(first: DetectedElement, second: DetectedElement) -> bool:
    both_tables = first.element_type == second.element_type == ElementType.TABLE
    return both_tables or {first.element_type, second.element_type} <= VISUAL_TYPES
