"""Page du PDF et page imprimée ne sont pas la même chose."""

from __future__ import annotations

import re
from typing import Any

from src.domains.evidence.detection.patterns import PRINTED_PAGE_RE
from src.domains.evidence.evidence_contract import PageIdentity


def page_identity(
    document_id: str,
    page_index: int,
    text: str,
    *,
    blocks: list[dict[str, Any]] | None = None,
    width: float | None = None,
    height: float | None = None,
) -> PageIdentity:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    candidates = lines[:3] + lines[-3:]
    printed_raw = _printed_page_from_margin(blocks or [], width, height)
    if printed_raw is None:
        for candidate in candidates:
            match = PRINTED_PAGE_RE.match(candidate)
            if match:
                printed_raw = match.group(1)
                break
    chapter_match = re.search(r"\bchapter\s+(\d+|[ivxlcdm]+)\b", text, re.I)
    return PageIdentity(
        document_page_id=f"{document_id}:p{page_index + 1:06d}",
        pdf_page_index=page_index,
        pdf_page_number=page_index + 1,
        printed_page_raw=printed_raw,
        printed_page_normalized=int(printed_raw) if printed_raw else None,
        printed_page_confidence=_printed_page_confidence(printed_raw, page_index),
        chapter=chapter_match.group(1) if chapter_match else None,
    )


def _printed_page_confidence(printed_raw: str | None, page_index: int) -> float:
    """Return conservative confidence for an OCR-derived printed page.

    A single isolated digit is often a damaged fragment of a multi-digit page
    number (for example ``249`` becoming ``7``). It remains useful as a
    candidate, but must not be presented as a high-confidence mapping.
    """
    if printed_raw is None:
        return 0.0
    confidence = {1: 0.55, 2: 0.85}.get(len(printed_raw), 0.95)
    printed_number = int(printed_raw)
    pdf_number = page_index + 1
    if printed_number == pdf_number:
        confidence = min(0.99, confidence + 0.03)
    elif abs(printed_number - pdf_number) > 120:
        confidence = min(confidence, 0.35)
    return confidence


def _printed_page_from_margin(
    blocks: list[dict[str, Any]],
    width: float | None,
    height: float | None,
) -> str | None:
    """Prefer isolated numbers physically located in a page margin.

    OCR block order is not a reliable spatial order. A number from a table near
    the end of the OCR stream must not become the printed page number merely
    because it is one of the last text lines.
    """
    if not blocks or not width or not height:
        return None
    candidates: list[tuple[float, str]] = []
    for block in blocks:
        match = PRINTED_PAGE_RE.fullmatch(str(block.get("text", "")).strip())
        bbox = block.get("bbox", [])
        if match is None or len(bbox) != 4:
            continue
        x_center = (float(bbox[0]) + float(bbox[2])) / 2
        y_center = (float(bbox[1]) + float(bbox[3])) / 2
        vertical_margin = min(y_center / height, 1 - y_center / height)
        if vertical_margin > 0.16:
            continue
        horizontal_margin = min(x_center / width, 1 - x_center / width)
        candidates.append((vertical_margin + 0.15 * horizontal_margin, match.group(1)))
    return min(candidates, default=(0.0, None))[1]
