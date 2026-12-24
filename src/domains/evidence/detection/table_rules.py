"""Reconnaître un tableau et garder chaque signe et chaque décimale."""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

from src.domains.evidence.detection.patterns import NUMBER_RE
from src.domains.evidence.evidence_contract import ReviewStatus

Row = list[dict[str, Any]]


def parse_table_candidate(text: str) -> tuple[dict[str, Any], float]:
    """Au moins deux lignes, deux colonnes et trois nombres ; sinon ce n'est pas un tableau."""
    rows = [
        [table_cell(cell) for cell in cells]
        for line in text.splitlines()
        if len(cells := _cells(line.strip())) >= 2
    ]
    if len(rows) < 2:
        return {}, 0.0
    widths = [len(row) for row in rows]
    common_width, common_count = Counter(widths).most_common(1)[0]
    numeric_count = _numeric_cells(rows)
    if common_width < 2 or numeric_count < 3:
        return {}, 0.0
    regularity = common_count / len(rows)
    confidence = round(regularity * 0.7 + (numeric_count / sum(widths)) * 0.3, 3)
    return {"columns": common_width, "rows": rows}, confidence


def table_cell(raw: str) -> dict[str, Any]:
    normalized = raw.replace("−", "-").replace(",", ".").replace(" ", "")
    return {
        "raw_ocr": raw,
        "normalized_text": normalized,
        "numeric_value": _numeric_value(normalized),
        "sign": normalized[0] if normalized[:1] in {"-", "+"} else None,
        "decimal_digits": len(normalized.rsplit(".", 1)[1]) if "." in normalized else 0,
        "bbox": None,
        "ocr_confidence": None,
        "gemini_candidates": [],
        "gemini_confidence": None,
        "codex_review": None,
        "final_status": ReviewStatus.NEEDS_VISUAL_REVIEW.value,
    }


def _cells(line: str) -> list[str]:
    """Colonnes séparées par des espaces larges ; à défaut, par les nombres eux-mêmes."""
    cells = _filled(re.split(r"\t|\s{2,}", line))
    if len(cells) < 2 and len(NUMBER_RE.findall(line)) >= 3:
        return [cell.strip() for cell in re.split(r"\s+(?=[+\-−]?(?:\d|[.,]))", line)]
    return cells


def _filled(cells: list[str]) -> list[str]:
    return [cell.strip() for cell in cells if cell.strip()]


def _numeric_cells(rows: list[Row]) -> int:
    return sum(cell["numeric_value"] is not None for row in rows for cell in row)


def _numeric_value(normalized: str) -> float | None:
    if re.fullmatch(r"[+\-]?(?:\d+(?:\.\d+)?|\.\d+)", normalized):
        return float(normalized)
    if re.fullmatch(r"[+\-]?\d+/\d+", normalized):
        sign = -1.0 if normalized.startswith("-") else 1.0
        numerator, denominator = normalized.lstrip("+-").split("/")
        return sign * int(numerator) / int(denominator)
    return None
