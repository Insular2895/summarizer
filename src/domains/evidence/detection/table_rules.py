"""Reconnaître un tableau et garder chaque signe et chaque décimale."""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

from src.domains.evidence.detection.patterns import NUMBER_RE
from src.domains.evidence.evidence_contract import ReviewStatus


def parse_table_candidate(text: str) -> tuple[dict[str, Any], float]:
    rows: list[list[dict[str, Any]]] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        cells = [cell.strip() for cell in re.split(r"\t|\s{2,}", stripped) if cell.strip()]
        if len(cells) < 2:
            numbers = NUMBER_RE.findall(stripped)
            if len(numbers) >= 3:
                cells = [cell.strip() for cell in re.split(r"\s+(?=[+\-−]?(?:\d|[.,]))", stripped)]
        if len(cells) >= 2:
            rows.append([table_cell(cell) for cell in cells])
    if len(rows) < 2:
        return {}, 0.0
    widths = [len(row) for row in rows]
    common_width, common_count = Counter(widths).most_common(1)[0]
    numeric_count = sum(1 for row in rows for cell in row if cell.get("numeric_value") is not None)
    cell_count = sum(widths)
    if common_width < 2 or numeric_count < 3:
        return {}, 0.0
    structure_confidence = round(
        (common_count / len(rows)) * 0.7 + (numeric_count / cell_count) * 0.3, 3
    )
    return {"columns": common_width, "rows": rows}, structure_confidence


def table_cell(raw: str) -> dict[str, Any]:
    normalized = raw.replace("−", "-").replace(",", ".").replace(" ", "")
    numeric_value: float | None = None
    if re.fullmatch(r"[+\-]?(?:\d+(?:\.\d+)?|\.\d+)", normalized):
        numeric_value = float(normalized)
    elif re.fullmatch(r"[+\-]?\d+/\d+", normalized):
        sign = -1.0 if normalized.startswith("-") else 1.0
        fraction = normalized.lstrip("+-")
        numerator, denominator = fraction.split("/")
        numeric_value = sign * int(numerator) / int(denominator)
    decimal_digits = len(normalized.rsplit(".", 1)[1]) if "." in normalized else 0
    return {
        "raw_ocr": raw,
        "normalized_text": normalized,
        "numeric_value": numeric_value,
        "sign": "-" if normalized.startswith("-") else "+" if normalized.startswith("+") else None,
        "decimal_digits": decimal_digits,
        "bbox": None,
        "ocr_confidence": None,
        "gemini_candidates": [],
        "gemini_confidence": None,
        "codex_review": None,
        "final_status": ReviewStatus.NEEDS_VISUAL_REVIEW.value,
    }
