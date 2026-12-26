"""Nettoyer le Markdown extrait sans perdre d'information, et refuser une extraction trop pauvre.

Se répéter ne suffit pas pour être un en-tête : un loyer revient aussi chaque mois. Une ligne n'est
retirée que si sa place le prouve, au même bord d'au moins trois pages. Dans le doute, elle reste.
"""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass

# Écrit par nos lecteurs devant chaque page. Sans ces repères, rien n'est retiré.
PAGE = re.compile(r"^# Page (\d+)$")
# Notre avis, pas du contenu : il reste dans le document, sans compter dans sa qualité.
UNREAD_PAGE = "[Aucun texte lisible sur cette page du PDF : à vérifier dans l'original.]"
UNREAD = re.compile(rf"^# Page \d+\n\n{re.escape(UNREAD_PAGE)}$", re.MULTILINE)
NUMBERING = re.compile(r"^(?:page\s+)?(\d+)(?:\s*(?:/|sur|of)\s*(\d+))?$", re.IGNORECASE)
FEWEST_PAGES, LONGEST_HEADER = 3, 80


@dataclass
class Page:
    number: int
    lines: list[str]

    def edge(self, side: int) -> str:
        """Première (0) ou dernière (-1) ligne écrite, si la page garde autre chose sans elle."""
        written = [line.strip() for line in self.lines if line.strip()]
        return written[side] if len(written) > 1 else ""

    def drop_edge(self, side: int) -> None:
        places = [place for place, line in enumerate(self.lines) if line.strip()]
        del self.lines[places[side]]


def clean_markdown(markdown: str) -> str:
    lines = [line.rstrip() for line in markdown.replace("\r\n", "\n").splitlines()]
    before, pages = _split(lines)
    for side in (0, -1):
        _drop_numbering(pages, side)
        _drop_running_line(pages, side)
    kept = before + [line for page in pages for line in (f"# Page {page.number}", *page.lines)]
    result = re.sub(r"\n{3,}", "\n\n", "\n".join(kept)).strip()
    return f"{result}\n" if result else ""


def _split(lines: list[str]) -> tuple[list[str], list[Page]]:
    before: list[str] = []
    pages: list[Page] = []
    for line in lines:
        if found := PAGE.match(line):
            pages.append(Page(int(found[1]), []))
        else:
            (pages[-1].lines if pages else before).append(line)
    return before, pages


def _enough(count: int, pages: list[Page]) -> bool:
    return count >= FEWEST_PAGES and count * 2 > len(pages)


def _drop_numbering(pages: list[Page], side: int) -> None:
    """« 3 / 12 » en bas de la page 3 répète le repère ; « 3 / 4 » ailleurs est une fraction."""
    totals = {page.number: _numbered(page.edge(side), page.number) for page in pages}
    counts = Counter(total for total in totals.values() if total is not None)
    if not counts:
        return
    total, count = counts.most_common(1)[0]
    if _enough(count, pages):
        for page in pages:
            if totals[page.number] == total:
                page.drop_edge(side)


def _numbered(line: str, number: int) -> str | None:
    """Le total annoncé, vide s'il n'y en a pas ; None si ce n'est pas le numéro de la page.
    Un nombre seul reste : rien ne le distingue d'une donnée."""
    found = NUMBERING.match(line)
    if not found or int(found[1]) != number or line.isdigit():
        return None
    return found[2] or ""


def _drop_running_line(pages: list[Page], side: int) -> None:
    """Le titre courant reste une fois, au début. Une ligne chiffrée n'est jamais retirée."""
    counts = Counter(line for page in pages if _may_run(line := page.edge(side)))
    for text in [line for line, count in counts.items() if _enough(count, pages)]:
        for page in [page for page in pages if page.edge(side) == text][1:]:
            page.drop_edge(side)


def _may_run(line: str) -> bool:
    structure = line.startswith(("#", "|", "-", "*", ">", "["))
    has_number = any(sign.isdigit() for sign in line)
    return 0 < len(line) <= LONGEST_HEADER and not structure and not has_number


def is_usable_markdown(markdown: str) -> bool:
    text = UNREAD.sub("", markdown).strip()
    if len(text) < 200:
        return False
    headings = sum(1 for line in text.splitlines() if line.startswith("#"))
    paragraphs = sum(1 for block in text.split("\n\n") if len(block.strip()) > 80)
    return headings >= 1 or paragraphs >= 3
