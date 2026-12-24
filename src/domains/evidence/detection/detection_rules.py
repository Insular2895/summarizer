"""Trouver les tableaux, formules et figures d'une page.

Pour un bloc de texte, la première règle qui le reconnaît l'emporte : légende, tableau, formule.
"""

from __future__ import annotations

from typing import Any

from src.domains.evidence.detection.duplicate_rules import deduplicate
from src.domains.evidence.detection.element_rules import Finding, figure_type, new_element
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

MAX_ELEMENTS_PER_PAGE = 30
IMAGE_BLOCK = 1


def detect_elements(document_id: str, page_index: int, layout: PageLayout) -> list[DetectedElement]:
    page_text = "\n".join(str(block["text"]) for block in layout.blocks)
    page = page_identity(
        document_id,
        page_index,
        page_text,
        blocks=layout.blocks,
        width=layout.width,
        height=layout.height,
    )
    findings = [found for block in layout.blocks if (found := _read_block(block, layout))]
    findings = findings or _nearly_empty_page(page_text, layout)
    elements = [new_element(page, layout, found, index) for index, found in enumerate(findings)]
    return deduplicate(elements)[:MAX_ELEMENTS_PER_PAGE]


def _read_block(block: dict[str, Any], layout: PageLayout) -> Finding | None:
    bbox = BoundingBox(*[float(value) for value in block["bbox"]])
    text = str(block["text"]).strip()
    if int(block["block_type"]) == IMAGE_BLOCK:
        return _image(bbox) if large_enough(bbox, layout) else None
    if not text:
        return None
    if CAPTION_RE.search(text):
        return _caption(bbox, text, layout)
    return _table(bbox, text, layout) or _formula(bbox, text, layout)


def _image(bbox: BoundingBox) -> Finding:
    return Finding(ElementType.FIGURE, bbox, "", {"layout": 0.85, "numeric": None})


def _caption(bbox: BoundingBox, text: str, layout: PageLayout) -> Finding | None:
    caption = CAPTION_RE.search(text)
    # Body prose often starts a new OCR block at “Figure 13.1 shows…”.
    # It is a reference, not a second figure. Keeping it would create a
    # noisy duplicate evidence packet.
    if caption is None or CAPTION_REFERENCE_RE.match(text[caption.end() :]):
        return None
    is_table = caption.group("kind").lower() == "table"
    continued = is_table and CONTINUED_RE.search(text) is not None
    return Finding(
        ElementType.TABLE if is_table else figure_type(text),
        caption_region_bbox(bbox, layout),
        text,
        {"layout": 0.88, "numeric": 0.75},
        number=caption.group("number"),
        candidate={"raw_ocr": text, "continuation": True} if continued else None,
        alerts=(*layout.alerts, *(["table_continued_requires_context"] if continued else [])),
    )


def _table(bbox: BoundingBox, text: str, layout: PageLayout) -> Finding | None:
    candidate, structure = parse_table_candidate(text)
    if not candidate:
        return None
    confidence = {"layout": 0.80, "table_structure": structure, "numeric": 0.75}
    return Finding(
        ElementType.TABLE, bbox, text, confidence, candidate=candidate, alerts=layout.alerts
    )


def _formula(bbox: BoundingBox, text: str, layout: PageLayout) -> Finding | None:
    # A compact Greek/value row inside a table or figure is data, not a
    # standalone mathematical formula. Treating it as a formula creates
    # duplicate evidence and can hide the surrounding structure.
    if not FORMULA_RE.search(text) or GREEK_VALUE_RE.match(text):
        return None
    candidate: dict[str, Any] = {
        "raw_ocr": text,
        "latex_candidate": None,
        "plain_text_candidate": None,
        "ambiguous_tokens": [],
    }
    confidence = {"layout": 0.90, "formula": 0.65, "numeric": 0.75}
    return Finding(
        ElementType.FORMULA, bbox, text, confidence, candidate=candidate, alerts=layout.alerts
    )


def _nearly_empty_page(page_text: str, layout: PageLayout) -> list[Finding]:
    """Une page presque sans texte est signalée, sauf si elle se dit vide."""
    text = page_text.strip()
    if len(text) >= 80 or INTENTIONALLY_BLANK_RE.fullmatch(text):
        return []
    whole_page = BoundingBox(0, 0, layout.width, layout.height)
    return [
        Finding(
            ElementType.FIGURE,
            whole_page,
            page_text,
            {"layout": 0.40, "numeric": None},
            alerts=("page_has_too_little_extractable_text",),
        )
    ]
