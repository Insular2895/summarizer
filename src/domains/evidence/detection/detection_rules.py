"""Trouver les tableaux, formules et figures d'une page."""

from __future__ import annotations

from typing import Any

from src.domains.evidence.detection.duplicate_rules import deduplicate
from src.domains.evidence.detection.element_rules import figure_type, new_element
from src.domains.evidence.detection.page_number_rules import page_identity
from src.domains.evidence.detection.patterns import (
    CAPTION_RE,
    CAPTION_REFERENCE_RE,
    CONTINUED_RE,
    FORMULA_RE,
    GREEK_VALUE_RE,
    INTENTIONALLY_BLANK_RE,
)
from src.domains.evidence.detection.region_rules import caption_region_bbox, large_enough
from src.domains.evidence.detection.table_rules import parse_table_candidate
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    ElementType,
    PageLayout,
)


def detect_elements(document_id: str, page_index: int, layout: PageLayout) -> list[DetectedElement]:
    page_text = "\n".join(str(block["text"]) for block in layout.blocks)
    identity = page_identity(
        document_id,
        page_index,
        page_text,
        blocks=layout.blocks,
        width=layout.width,
        height=layout.height,
    )
    elements: list[DetectedElement] = []

    for block in layout.blocks:
        bbox = BoundingBox(*[float(value) for value in block["bbox"]])
        text = str(block["text"]).strip()
        block_type = int(block["block_type"])
        if block_type == 1:
            if large_enough(bbox, layout):
                elements.append(
                    new_element(
                        identity,
                        ElementType.FIGURE,
                        bbox,
                        "",
                        len(elements),
                        layout.rotation,
                        confidence={
                            "text": layout.text_confidence,
                            "layout": 0.85,
                            "numeric": None,
                        },
                        text_source=layout.text_source,
                    )
                )
            continue
        if not text:
            continue

        caption = CAPTION_RE.search(text)
        if caption:
            # Body prose often starts a new OCR block at “Figure 13.1 shows…”.
            # It is a reference, not a second figure. Keeping it would create a
            # noisy duplicate evidence packet.
            if CAPTION_REFERENCE_RE.match(text[caption.end() :]):
                continue
            kind = caption.group("kind").lower()
            element_type = ElementType.TABLE if kind == "table" else figure_type(text)
            number = caption.group("number")
            alerts = list(layout.alerts)
            candidate: dict[str, Any] | None = None
            if kind == "table" and CONTINUED_RE.search(text):
                alerts.append("table_continued_requires_context")
                candidate = {"raw_ocr": text, "continuation": True}
            elements.append(
                new_element(
                    identity,
                    element_type,
                    caption_region_bbox(bbox, layout),
                    text,
                    len(elements),
                    layout.rotation,
                    number=number,
                    candidate=candidate,
                    confidence={
                        "text": layout.text_confidence,
                        "layout": 0.88,
                        "numeric": 0.75,
                    },
                    text_source=layout.text_source,
                    alerts=alerts,
                )
            )
            continue

        table_candidate, table_confidence = parse_table_candidate(text)
        if table_candidate:
            elements.append(
                new_element(
                    identity,
                    ElementType.TABLE,
                    bbox,
                    text,
                    len(elements),
                    layout.rotation,
                    candidate=table_candidate,
                    confidence={
                        "text": layout.text_confidence,
                        "layout": 0.80,
                        "table_structure": table_confidence,
                        "numeric": 0.75,
                    },
                    text_source=layout.text_source,
                    alerts=list(layout.alerts),
                )
            )
            continue

        # A compact Greek/value row inside a table or figure is data, not a
        # standalone mathematical formula. Treating it as a formula creates
        # duplicate evidence and can hide the surrounding structure.
        if FORMULA_RE.search(text) and not GREEK_VALUE_RE.match(text):
            elements.append(
                new_element(
                    identity,
                    ElementType.FORMULA,
                    bbox,
                    text,
                    len(elements),
                    layout.rotation,
                    candidate={
                        "raw_ocr": text,
                        "latex_candidate": None,
                        "plain_text_candidate": None,
                        "ambiguous_tokens": [],
                    },
                    confidence={
                        "text": layout.text_confidence,
                        "layout": 0.90,
                        "formula": 0.65,
                        "numeric": 0.75,
                    },
                    text_source=layout.text_source,
                    alerts=list(layout.alerts),
                )
            )

    if (
        not elements
        and len(page_text.strip()) < 80
        and not INTENTIONALLY_BLANK_RE.fullmatch(page_text.strip())
    ):
        elements.append(
            new_element(
                identity,
                ElementType.FIGURE,
                BoundingBox(0, 0, layout.width, layout.height),
                page_text,
                0,
                layout.rotation,
                confidence={
                    "text": layout.text_confidence,
                    "layout": 0.40,
                    "numeric": None,
                },
                alerts=["page_has_too_little_extractable_text"],
                text_source=layout.text_source,
            )
        )
    return deduplicate(elements)[:30]


def _expanded_bbox(bbox: BoundingBox, layout: PageLayout, margin: float) -> BoundingBox:
    return BoundingBox(
        max(0, bbox.x0 - margin),
        max(0, bbox.y0 - margin),
        min(layout.width, bbox.x1 + margin),
        min(layout.height, bbox.y1 + margin),
    )
