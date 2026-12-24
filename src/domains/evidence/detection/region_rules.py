"""Zones de la page : tailles, recouvrements, région sous une légende."""

from __future__ import annotations

from src.domains.evidence.detection.patterns import CAPTION_RE
from src.domains.evidence.evidence_contract import BoundingBox, PageLayout


def large_enough(bbox: BoundingBox, layout: PageLayout) -> bool:
    return (bbox.x1 - bbox.x0) * (bbox.y1 - bbox.y0) >= layout.width * layout.height * 0.04


def caption_region_bbox(bbox: BoundingBox, layout: PageLayout) -> BoundingBox:
    """Include the visual object below a caption, not only the caption text.

    PDF layout engines often expose a caption as one text block and a table or
    chart as a separate block (or no text block at all).  A narrow caption crop
    therefore gives a multimodal reviewer less evidence than the full page.
    We use the next caption as a deterministic boundary and otherwise reserve
    up to 55% of the page height below the caption.  The full page remains in
    every evidence packet, so this deliberately favours recall over precision.
    """
    next_caption_y: float | None = None
    for block in layout.blocks:
        text = str(block.get("text", "")).strip()
        block_bbox = block.get("bbox", [])
        if len(block_bbox) != 4 or not CAPTION_RE.search(text):
            continue
        candidate_y = float(block_bbox[1])
        if candidate_y > bbox.y0 + 2 and (next_caption_y is None or candidate_y < next_caption_y):
            next_caption_y = candidate_y

    lower_bound = min(layout.height, bbox.y0 + layout.height * 0.55)
    if next_caption_y is not None:
        lower_bound = min(lower_bound, max(bbox.y1, next_caption_y - 8))
    return BoundingBox(
        8,
        max(0, bbox.y0 - 8),
        max(8, layout.width - 8),
        max(bbox.y1, lower_bound),
    )


def overlap_ratio(inner: BoundingBox, outer: BoundingBox) -> float:
    intersection_width = max(0.0, min(inner.x1, outer.x1) - max(inner.x0, outer.x0))
    intersection_height = max(0.0, min(inner.y1, outer.y1) - max(inner.y0, outer.y0))
    intersection = intersection_width * intersection_height
    area = max(0.0, inner.x1 - inner.x0) * max(0.0, inner.y1 - inner.y0)
    return intersection / area if area else 0.0
