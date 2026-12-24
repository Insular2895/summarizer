"""Construire un élément détecté."""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from src.domains.evidence.detection.patterns import CHART_RE, PAYOFF_RE, PL_DIAGRAM_RE
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    ElementType,
    PageIdentity,
    PageLayout,
    ReviewStatus,
)

VISUAL_TYPES = {ElementType.FIGURE, ElementType.CHART, ElementType.PAYOFF_DIAGRAM}


@dataclass(frozen=True)
class Finding:
    """Ce qu'un bloc de la page a révélé, avant d'en faire un élément."""

    element_type: ElementType
    bbox: BoundingBox
    text: str
    confidence: Mapping[str, float | None]
    number: str | None = None
    candidate: dict[str, Any] | None = None
    alerts: tuple[str, ...] = ()


def new_element(
    page: PageIdentity, layout: PageLayout, finding: Finding, ordinal: int
) -> DetectedElement:
    """Une image n'est jamais lue comme des données : elle reste `image_only`."""
    visual = finding.element_type in VISUAL_TYPES
    is_table = finding.element_type == ElementType.TABLE
    return DetectedElement(
        element_id=_element_id(page, finding, ordinal),
        element_type=finding.element_type,
        page=page,
        bbox=finding.bbox,
        raw_text=finding.text,
        rotation=layout.rotation,
        table_number=finding.number if is_table else None,
        figure_number=None if is_table else finding.number,
        extraction_candidate=finding.candidate or {"raw_ocr": finding.text},
        confidence={"text": layout.text_confidence, **finding.confidence},
        alerts=[*finding.alerts, *_page_alerts(page)],
        status=ReviewStatus.IMAGE_ONLY if visual else ReviewStatus.NEEDS_VISUAL_REVIEW,
        text_source=layout.text_source,
        data_digitized=False if visual else None,
    )


def figure_type(text: str) -> ElementType:
    if PAYOFF_RE.search(text) or PL_DIAGRAM_RE.search(text):
        return ElementType.PAYOFF_DIAGRAM
    if CHART_RE.search(text):
        return ElementType.CHART
    return ElementType.FIGURE


def _element_id(page: PageIdentity, finding: Finding, ordinal: int) -> str:
    kind = finding.element_type.value.replace("_diagram", "")
    number = re.sub(r"[^0-9a-z]+", "-", (finding.number or "").lower()).strip("-")
    return f"p{page.pdf_page_number:06d}-{kind}-{number or f'{ordinal + 1:02d}'}"


def _page_alerts(page: PageIdentity) -> list[str]:
    doubtful = page.printed_page_raw and page.printed_page_confidence < 0.8
    return ["printed_page_mapping_low_confidence"] if doubtful else []
