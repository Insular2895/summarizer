"""Lire le tableau de mots produit par Tesseract."""

from __future__ import annotations

import csv
from dataclasses import dataclass

WORD_LEVEL = "5"


@dataclass(frozen=True)
class Word:
    text: str
    page: int
    block: int
    paragraph: int
    line: int
    left: int
    top: int
    width: int
    height: int
    confidence: float

    @property
    def right(self) -> int:
        return self.left + self.width


def read_words(tsv: str) -> list[Word]:
    # Couper sur \n seul : un mot reconnu peut contenir un autre séparateur Unicode.
    lines = (f"{line}\n" for line in tsv.split("\n"))
    words: list[Word] = []
    for row in csv.DictReader(lines, delimiter="\t"):
        text = (row.get("text") or "").strip()
        if text and row.get("level") == WORD_LEVEL:
            words.append(_word(text, row))
    return words


def _word(text: str, row: dict[str, str]) -> Word:
    return Word(
        text=text,
        page=_whole(row.get("page_num")),
        block=_whole(row.get("block_num")),
        paragraph=_whole(row.get("par_num")),
        line=_whole(row.get("line_num")),
        left=_whole(row.get("left")),
        top=_whole(row.get("top")),
        width=_whole(row.get("width")),
        height=_whole(row.get("height")),
        confidence=_confidence(row.get("conf")),
    )


def _whole(value: str | None) -> int:
    try:
        return int(value or 0)
    except ValueError:
        return 0


def _confidence(value: str | None) -> float:
    """-1 : Tesseract n'annonce rien."""
    try:
        return float(value or -1)
    except ValueError:
        return -1
