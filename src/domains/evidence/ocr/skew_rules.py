"""Mesurer l'inclinaison d'un scan sans modifier l'image."""

from __future__ import annotations

import csv
import io
import math
import statistics

from src.domains.evidence.ocr.ocr_rules import as_int


def estimate_skew_degrees(tsv: str) -> float:
    """Estimate small scan skew from word baselines without changing the image.

    The estimate is deliberately conservative.  It is only used to trigger a
    visual review; deskewing is left to the evidence renderer so no OCR value is
    silently transformed.
    """
    lines: dict[tuple[int, int, int, int], list[tuple[float, float]]] = {}
    reader = csv.DictReader(io.StringIO(tsv), delimiter="\t")
    for row in reader:
        if row.get("level") != "5" or not (row.get("text") or "").strip():
            continue
        key = (
            as_int(row.get("page_num")),
            as_int(row.get("block_num")),
            as_int(row.get("par_num")),
            as_int(row.get("line_num")),
        )
        x = as_int(row.get("left")) + as_int(row.get("width")) / 2
        y = as_int(row.get("top")) + as_int(row.get("height")) / 2
        lines.setdefault(key, []).append((x, y))

    angles: list[float] = []
    for points in lines.values():
        if len(points) < 3:
            continue
        mean_x = statistics.fmean(point[0] for point in points)
        mean_y = statistics.fmean(point[1] for point in points)
        denominator = sum((x - mean_x) ** 2 for x, _ in points)
        if denominator <= 0:
            continue
        slope = sum((x - mean_x) * (y - mean_y) for x, y in points) / denominator
        angle = math.degrees(math.atan(slope))
        if abs(angle) <= 8:
            angles.append(angle)
    return round(statistics.median(angles), 3) if angles else 0.0
