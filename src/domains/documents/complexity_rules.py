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


# À partir de combien, combien de points, et pourquoi. Le palier le plus haut d'abord.
Step = tuple[int, int, str]
PAGES: tuple[Step, ...] = ((150, 2, "document long"), (60, 1, "document de taille moyenne"))
IMAGES: tuple[Step, ...] = ((8, 2, "nombreuses images détectées"), (3, 1, "images détectées"))
TABLES: tuple[Step, ...] = (
    (10, 2, "structure de tableaux probable"),
    (3, 1, "quelques tableaux probables"),
)
FORMULAS: tuple[Step, ...] = (
    (5, 2, "formules ou notation technique probable"),
    (1, 1, "notation technique détectée"),
)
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
    found = [(4, "PDF probablement scanné ou très visuel")] if scanned_likely else []
    measures = (page_count, image_count, table_hints, formula_hints)
    for value, steps in zip(measures, (PAGES, IMAGES, TABLES, FORMULAS), strict=True):
        found += _highest_step(value, steps)
    if avg_chars >= 900 and not found:
        found.append((0, "texte extractible dense et simple"))
    if avg_chars < 120 and not scanned_likely:
        found.append((1, "peu de texte extractible"))
    reasons = [reason for _, reason in found] or ["texte extractible simple"]
    return _level(sum(points for points, _ in found)), reasons


def _level(score: int) -> str:
    if score >= 4:
        return "high"
    return "medium" if score >= 2 else "low"


def _highest_step(value: int, steps: tuple[Step, ...]) -> list[tuple[int, str]]:
    return [(points, reason) for least, points, reason in steps if value >= least][:1]
