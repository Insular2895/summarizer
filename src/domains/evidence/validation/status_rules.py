"""Décider si une lecture est acceptée. Dans le doute, jamais.

Chaque étape peut arrêter la décision ; `machine_verified_with_visual_check` n'est rendu
que si toutes ont été franchies.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, ElementType, ReviewStatus

CRITICAL_TOKENS = ("sign", "decimal", "column", "formula", "break-even", "greek", "payoff")
ALERTS_NEEDING_A_LOOK = {
    "external_annotations_detected",
    "scan_skew_detected",
    "table_continued_requires_context",
    "figure_caption_on_previous_page",
}
VISUAL_TYPES = {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}
LOWEST_CONFIDENCE = {"numeric": 0.95, "table_structure": 0.90, "formula": 0.90}
FORMULA_READINGS = ("latex_candidate", "plain_text_candidate", "formula")

Review = dict[str, Any]
Decision = Callable[[DetectedElement, Review], ReviewStatus | None]


def status_after_visual_review(element: DetectedElement, review: Review) -> ReviewStatus:
    for decide in DECISIONS:
        status = decide(element, review)
        if status is not None:
            return status
    return ReviewStatus.MACHINE_VERIFIED_WITH_VISUAL_CHECK


def _already_blocked(element: DetectedElement, _review: Review) -> ReviewStatus | None:
    # A visual model may add evidence, but it must never override a failed
    # deterministic control such as a column shift or arithmetic mismatch.
    return ReviewStatus.BLOCKED if element.status == ReviewStatus.BLOCKED else None


def _image_or_type_doubtful(element: DetectedElement, review: Review) -> ReviewStatus | None:
    if not review.get("media_readable"):
        return ReviewStatus.HUMAN_REVIEW_REQUIRED
    if review.get("observed_type") != element.element_type.value:
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if ALERTS_NEEDING_A_LOOK.intersection(element.alerts):
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    return None


def _reviewer_refuses(_element: DetectedElement, review: Review) -> ReviewStatus | None:
    recommendation = str(review.get("recommended_status", ""))
    for status in (ReviewStatus.BLOCKED, ReviewStatus.HUMAN_REVIEW_REQUIRED):
        if recommendation == status.value:
            return status
    return None


def _images_carry_no_data(element: DetectedElement, _review: Review) -> ReviewStatus | None:
    return ReviewStatus.IMAGE_ONLY if element.element_type in VISUAL_TYPES else None


def _readings_disagree(_element: DetectedElement, review: Review) -> ReviewStatus | None:
    disagreements = review.get("disagreements", [])
    if any(_changes_a_value(disagreement) for disagreement in disagreements):
        return ReviewStatus.BLOCKED
    if disagreements or review.get("ambiguous_regions") or review.get("missing_context"):
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if review.get("recommended_status") == ReviewStatus.NEEDS_VISUAL_REVIEW.value:
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    return None


def _confidence_too_low(_element: DetectedElement, review: Review) -> ReviewStatus | None:
    confidence = review.get("confidence", {})
    for name, lowest in LOWEST_CONFIDENCE.items():
        value = confidence.get(name)
        if value is not None and float(value) < lowest:
            return ReviewStatus.NEEDS_VISUAL_REVIEW
    return None


def _nothing_was_read(element: DetectedElement, review: Review) -> ReviewStatus | None:
    raw = review.get("structure")
    structure = raw if isinstance(raw, dict) else {}
    required = {
        ElementType.TABLE: bool(structure.get("rows")),
        ElementType.FORMULA: any(structure.get(key) for key in FORMULA_READINGS),
    }
    read = required.get(element.element_type, True)
    return None if read else ReviewStatus.NEEDS_VISUAL_REVIEW


DECISIONS: tuple[Decision, ...] = (
    _already_blocked,
    _image_or_type_doubtful,
    _reviewer_refuses,
    _images_carry_no_data,
    _readings_disagree,
    _confidence_too_low,
    _nothing_was_read,
)


def _changes_a_value(disagreement: dict[str, Any]) -> bool:
    serialized = str(disagreement).lower()
    if any(token in serialized for token in CRITICAL_TOKENS):
        return True
    read = _numeric_signature(str(disagreement.get("ocr_value", "")))
    preferred = _numeric_signature(str(disagreement.get("preferred_candidate", "")))
    return read != preferred


def _numeric_signature(value: str) -> list[str]:
    return [
        token.replace("−", "-").replace(",", ".").replace(" ", "")
        for token in re.findall(r"[+\-−]?\s*(?:\d+(?:[.,]\d+)?|[.,]\d+|\d+\s*/\s*\d+)", value)
    ]
