"""Mesurer l'inclinaison d'un scan sans modifier l'image."""

from __future__ import annotations

import math
import statistics

from src.domains.evidence.ocr.tsv_rules import read_words

Point = tuple[float, float]
MAX_PLAUSIBLE_DEGREES = 8


def estimate_skew_degrees(tsv: str) -> float:
    """Estimate small scan skew from word baselines without changing the image.

    The estimate is deliberately conservative.  It is only used to trigger a
    visual review; deskewing is left to the evidence renderer so no OCR value is
    silently transformed.
    """
    lines: dict[tuple[int, int, int, int], list[Point]] = {}
    for word in read_words(tsv):
        key = (word.page, word.block, word.paragraph, word.line)
        center = (word.left + word.width / 2, word.top + word.height / 2)
        lines.setdefault(key, []).append(center)
    angles = [angle for points in lines.values() if (angle := _angle(points)) is not None]
    return round(statistics.median(angles), 3) if angles else 0.0


def _angle(points: list[Point]) -> float | None:
    """Pente d'une ligne d'au moins trois mots, par moindres carrés."""
    if len(points) < 3:
        return None
    mean_x = statistics.fmean(x for x, _ in points)
    mean_y = statistics.fmean(y for _, y in points)
    spread = sum((x - mean_x) ** 2 for x, _ in points)
    if spread <= 0:
        return None
    slope = sum((x - mean_x) * (y - mean_y) for x, y in points) / spread
    angle = math.degrees(math.atan(slope))
    return angle if abs(angle) <= MAX_PLAUSIBLE_DEGREES else None
