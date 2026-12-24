"""Construire un élément détecté."""

from __future__ import annotations

import re
from typing import Any

from src.domains.evidence.detection.patterns import CHART_RE, PAYOFF_RE, PL_DIAGRAM_RE
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    ElementType,
    PageIdentity,
    ReviewStatus,
)


def new_element(
    page: PageIdentity,
    element_type: ElementType,
    bbox: BoundingBox,
    text: str,
    ordinal: int,
    rotation: int,
    *,
    number: str | None = None,
    candidate: dict[str, Any] | None = None,
    confidence: dict[str, float | None] | None = None,
    alerts: list[str] | None = None,
    text_source: str = "native_pdf_text",
) -> DetectedElement:
    prefix = element_type.value.replace("_diagram", "")
    number_slug = re.sub(r"[^0-9a-z]+", "-", number.lower()).strip("-") if number else ""
    suffix = number_slug or f"{ordinal + 1:02d}"
    element_alerts = list(alerts or [])
    if page.printed_page_raw and page.printed_page_confidence < 0.8:
        element_alerts.append("printed_page_mapping_low_confidence")
    return DetectedElement(
        element_id=f"p{page.pdf_page_number:06d}-{prefix}-{suffix}",
        element_type=element_type,
        page=page,
        bbox=bbox,
        raw_text=text,
        rotation=rotation,
        table_number=number if element_type == ElementType.TABLE else None,
        figure_number=number if element_type != ElementType.TABLE else None,
        extraction_candidate=candidate or {"raw_ocr": text},
        confidence=confidence or {},
        alerts=element_alerts,
        status=(
            ReviewStatus.IMAGE_ONLY
            if element_type in {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}
            else ReviewStatus.NEEDS_VISUAL_REVIEW
        ),
        text_source=text_source,
        data_digitized=(
            False
            if element_type in {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}
            else None
        ),
    )


def figure_type(text: str) -> ElementType:
    if PAYOFF_RE.search(text) or PL_DIAGRAM_RE.search(text):
        return ElementType.PAYOFF_DIAGRAM
    if CHART_RE.search(text):
        return ElementType.CHART
    return ElementType.FIGURE
