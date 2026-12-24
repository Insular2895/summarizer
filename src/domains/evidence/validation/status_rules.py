"""Décider si une lecture est acceptée. Dans le doute, jamais."""

from __future__ import annotations

import re
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, ElementType, ReviewStatus

CRITICAL_TOKENS = ("sign", "decimal", "column", "formula", "break-even", "greek", "payoff")


def status_after_visual_review(element: DetectedElement, review: dict[str, Any]) -> ReviewStatus:
    # A visual model may add evidence, but it must never override a failed
    # deterministic control such as a column shift or arithmetic mismatch.
    if element.status == ReviewStatus.BLOCKED:
        return ReviewStatus.BLOCKED
    if not review.get("media_readable"):
        return ReviewStatus.HUMAN_REVIEW_REQUIRED
    if review.get("observed_type") != element.element_type.value:
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if any(
        alert in element.alerts
        for alert in {
            "external_annotations_detected",
            "scan_skew_detected",
            "table_continued_requires_context",
            "figure_caption_on_previous_page",
        }
    ):
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    recommendation = str(review.get("recommended_status", ""))
    if recommendation == ReviewStatus.BLOCKED.value:
        return ReviewStatus.BLOCKED
    if recommendation == ReviewStatus.HUMAN_REVIEW_REQUIRED.value:
        return ReviewStatus.HUMAN_REVIEW_REQUIRED
    if element.element_type in {
        ElementType.FIGURE,
        ElementType.CHART,
        ElementType.PAYOFF_DIAGRAM,
    }:
        return ReviewStatus.IMAGE_ONLY
    disagreements = review.get("disagreements", [])
    for disagreement in disagreements:
        serialized = str(disagreement).lower()
        if any(token in serialized for token in CRITICAL_TOKENS):
            return ReviewStatus.BLOCKED
        if _numeric_signature(str(disagreement.get("ocr_value", ""))) != _numeric_signature(
            str(disagreement.get("preferred_candidate", ""))
        ):
            return ReviewStatus.BLOCKED
    if disagreements or review.get("ambiguous_regions") or review.get("missing_context"):
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if recommendation == ReviewStatus.NEEDS_VISUAL_REVIEW.value:
        return ReviewStatus.NEEDS_VISUAL_REVIEW

    confidence = review.get("confidence", {})
    numeric = confidence.get("numeric")
    structure = confidence.get("table_structure")
    formula = confidence.get("formula")
    if numeric is not None and float(numeric) < 0.95:
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if structure is not None and float(structure) < 0.90:
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if formula is not None and float(formula) < 0.90:
        return ReviewStatus.NEEDS_VISUAL_REVIEW

    structure_value = review.get("structure")
    if element.element_type == ElementType.TABLE and (
        not isinstance(structure_value, dict) or not structure_value.get("rows")
    ):
        return ReviewStatus.NEEDS_VISUAL_REVIEW
    if element.element_type == ElementType.FORMULA and (
        not isinstance(structure_value, dict)
        or not any(
            structure_value.get(key)
            for key in ("latex_candidate", "plain_text_candidate", "formula")
        )
    ):
        return ReviewStatus.NEEDS_VISUAL_REVIEW

    return ReviewStatus.MACHINE_VERIFIED_WITH_VISUAL_CHECK


def _numeric_signature(value: str) -> list[str]:
    return [
        token.replace("−", "-").replace(",", ".").replace(" ", "")
        for token in re.findall(r"[+\-−]?\s*(?:\d+(?:[.,]\d+)?|[.,]\d+|\d+\s*/\s*\d+)", value)
    ]
