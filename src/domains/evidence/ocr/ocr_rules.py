"""Du résultat de Tesseract aux blocs de texte. Aucune valeur n'est corrigée."""

from __future__ import annotations

import statistics
from dataclasses import dataclass
from typing import Any

from src.domains.evidence.evidence_contract import PageLayout
from src.domains.evidence.ocr.tsv_rules import Word, read_words

POINTS_PER_INCH = 72


@dataclass(frozen=True)
class PageScale:
    """Des pixels de l'image aux points de la page."""

    x: float
    y: float


def should_run_ocr(layout: PageLayout, minimum_native_characters: int = 120) -> bool:
    native_text = "".join(
        str(block.get("text", ""))
        for block in layout.blocks
        if int(block.get("block_type", 0)) == 0
    )
    return len(native_text.strip()) < minimum_native_characters


def tsv_to_blocks(
    tsv: str, *, page_width: float, page_height: float, dpi: int
) -> tuple[list[dict[str, Any]], list[float]]:
    """Un bloc par ligne lue, puis la confiance de chaque mot."""
    words = read_words(tsv)
    lines: dict[tuple[int, int, int], list[Word]] = {}
    for word in words:
        lines.setdefault((word.block, word.paragraph, word.line), []).append(word)
    scale = PageScale(_ratio(page_width, dpi), _ratio(page_height, dpi))
    blocks = [_block(number, line, scale) for number, line in enumerate(lines.values())]
    return blocks, [word.confidence for word in words if word.confidence >= 0]


def _ratio(points: float, dpi: int) -> float:
    return points / max(1, round(points * dpi / POINTS_PER_INCH))


def _block(number: int, line: list[Word], scale: PageScale) -> dict[str, Any]:
    words = sorted(line, key=lambda word: word.left)
    return {
        "bbox": [
            min(word.left for word in words) * scale.x,
            min(word.top for word in words) * scale.y,
            max(word.right for word in words) * scale.x,
            max(word.top + word.height for word in words) * scale.y,
        ],
        "text": _joined(words),
        "block_number": number,
        "block_type": 0,
        "ocr_confidence": _mean_confidence(words),
    }


def _joined(words: list[Word]) -> str:
    """Un écart large devient une tabulation : c'est ce qui garde les colonnes."""
    wide = max(12, statistics.median(word.height for word in words) * 1.5)
    text = words[0].text
    for previous, word in zip(words, words[1:], strict=False):
        text += ("\t" if word.left - previous.right > wide else " ") + word.text
    return text


def _mean_confidence(words: list[Word]) -> float | None:
    values = [word.confidence for word in words if word.confidence >= 0]
    return statistics.fmean(values) / 100 if values else None
