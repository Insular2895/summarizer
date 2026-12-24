"""Un PDF est-il simple, technique ou scanné ?"""

from __future__ import annotations

import re
from dataclasses import dataclass, field


@dataclass(frozen=True)
class PdfComplexity:
    page_count: int
    sampled_pages: int
    extracted_chars: int
    avg_chars_per_page: int
    image_count: int
    table_hint_count: int
    formula_hint_count: int
    scanned_likely: bool
    complexity: str
    reasons: list[str] = field(default_factory=list)


FORMULA_RE = re.compile(r"[∑∫√≈≤≥∞]|(?:\b[a-zA-Z]\s*=\s*[-+*/()\w\s]+)")


def pages_to_sample(page_count: int, max_sample_pages: int) -> list[int]:
    if page_count <= 0:
        return []
    if page_count <= max_sample_pages:
        return list(range(page_count))
    raw_indexes = {
        0,
        1,
        2,
        page_count // 4,
        page_count // 2,
        (page_count * 3) // 4,
        page_count - 2,
        page_count - 1,
    }
    return sorted(index for index in raw_indexes if 0 <= index < page_count)[:max_sample_pages]


def count_table_hints(text: str) -> int:
    hints = 0
    for line in text.splitlines():
        parts = [part for part in re.split(r"\s{2,}|\t", line.strip()) if part]
        if len(parts) >= 3:
            hints += 1
    return hints


def classify(
    page_count: int,
    avg_chars: int,
    image_count: int,
    table_hints: int,
    formula_hints: int,
    scanned_likely: bool,
) -> tuple[str, list[str]]:
    reasons: list[str] = []
    score = 0
    if scanned_likely:
        score += 4
        reasons.append("PDF probablement scanné ou très visuel")
    if page_count >= 150:
        score += 2
        reasons.append("document long")
    elif page_count >= 60:
        score += 1
        reasons.append("document de taille moyenne")
    if image_count >= 8:
        score += 2
        reasons.append("nombreuses images détectées")
    elif image_count >= 3:
        score += 1
        reasons.append("images détectées")
    if table_hints >= 10:
        score += 2
        reasons.append("structure de tableaux probable")
    elif table_hints >= 3:
        score += 1
        reasons.append("quelques tableaux probables")
    if formula_hints >= 5:
        score += 2
        reasons.append("formules ou notation technique probable")
    elif formula_hints >= 1:
        score += 1
        reasons.append("notation technique détectée")
    if avg_chars >= 900 and score == 0:
        reasons.append("texte extractible dense et simple")
    if avg_chars < 120 and not scanned_likely:
        score += 1
        reasons.append("peu de texte extractible")

    if score >= 4:
        return "high", reasons
    if score >= 2:
        return "medium", reasons
    return "low", reasons or ["texte extractible simple"]
