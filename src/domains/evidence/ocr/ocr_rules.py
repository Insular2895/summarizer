"""Du résultat de Tesseract aux blocs de texte. Aucune valeur n'est corrigée."""

from __future__ import annotations

import csv
import io
import statistics
from typing import Any

from src.domains.evidence.evidence_contract import PageLayout


def should_run_ocr(layout: PageLayout, minimum_native_characters: int = 120) -> bool:
    native_text = "".join(
        str(block.get("text", ""))
        for block in layout.blocks
        if int(block.get("block_type", 0)) == 0
    )
    return len(native_text.strip()) < minimum_native_characters


def tsv_to_blocks(
    tsv: str,
    *,
    page_width: float,
    page_height: float,
    dpi: int,
) -> tuple[list[dict[str, Any]], list[float]]:
    grouped: dict[tuple[int, int, int], list[dict[str, Any]]] = {}
    confidences: list[float] = []
    reader = csv.DictReader(io.StringIO(tsv), delimiter="\t")
    for row in reader:
        text = (row.get("text") or "").strip()
        if not text or row.get("level") != "5":
            continue
        confidence = as_float(row.get("conf"), default=-1)
        if confidence >= 0:
            confidences.append(confidence)
        key = (
            as_int(row.get("block_num")),
            as_int(row.get("par_num")),
            as_int(row.get("line_num")),
        )
        grouped.setdefault(key, []).append(
            {
                "text": text,
                "left": as_int(row.get("left")),
                "top": as_int(row.get("top")),
                "width": as_int(row.get("width")),
                "height": as_int(row.get("height")),
                "confidence": confidence,
            }
        )

    scale_x = page_width / max(1, round(page_width * dpi / 72))
    scale_y = page_height / max(1, round(page_height * dpi / 72))
    blocks: list[dict[str, Any]] = []
    for block_number, words in enumerate(grouped.values()):
        words.sort(key=lambda value: value["left"])
        x0 = min(word["left"] for word in words)
        y0 = min(word["top"] for word in words)
        x1 = max(word["left"] + word["width"] for word in words)
        y1 = max(word["top"] + word["height"] for word in words)
        median_height = statistics.median(word["height"] for word in words)
        parts: list[str] = []
        previous_right: int | None = None
        for word in words:
            if previous_right is not None:
                gap = word["left"] - previous_right
                parts.append("\t" if gap > max(12, median_height * 1.5) else " ")
            parts.append(word["text"])
            previous_right = word["left"] + word["width"]
        blocks.append(
            {
                "bbox": [x0 * scale_x, y0 * scale_y, x1 * scale_x, y1 * scale_y],
                "text": "".join(parts),
                "block_number": block_number,
                "block_type": 0,
                "ocr_confidence": _mean_confidence(words),
            }
        )
    return blocks, confidences


def _mean_confidence(words: list[dict[str, Any]]) -> float | None:
    values = [float(word["confidence"]) for word in words if word["confidence"] >= 0]
    return statistics.fmean(values) / 100 if values else None


def as_int(value: str | None) -> int:
    try:
        return int(value or 0)
    except ValueError:
        return 0


def as_float(value: str | None, *, default: float) -> float:
    try:
        return float(value or default)
    except ValueError:
        return default
