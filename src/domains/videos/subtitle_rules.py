"""Des sous-titres au texte, en gardant l'heure de chaque ligne dite.

Une ligne portée par le défilement n'est écrite qu'une fois. Un nombre redit reste.
"""

from __future__ import annotations

import html
import re
from collections.abc import Iterator
from dataclasses import dataclass, field

CLOCK = r"(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})"
TIMESTAMP_RE = re.compile(rf"^{CLOCK}\s+-->\s+{CLOCK}")
TAG_RE = re.compile(r"<[^>]+>")
NOT_SPOKEN = ("NOTE", "STYLE", "REGION")
# Sous-titres automatiques : un passage de quelques millièmes ne fait que porter la ligne d'avant.
SCROLL_MS = 50


@dataclass
class Cue:
    """Un passage affiché. Sans heure : le texte écrit hors de tout passage."""

    start_ms: int | None = None
    end_ms: int = 0
    lines: list[str] = field(default_factory=list)

    @property
    def scrolls(self) -> bool:
        return self.start_ms is not None and self.end_ms - self.start_ms <= SCROLL_MS


@dataclass(frozen=True)
class SpokenLine:
    start_ms: int | None
    text: str


def subtitle_to_text(subtitle: str) -> str:
    return "".join(f"{line.text}\n" for line in spoken_lines(subtitle))


def subtitle_to_timed_text(subtitle: str) -> str:
    """`[00:12:05] texte`, pour retrouver un passage. Vide quand la source ne donne aucune heure."""
    lines = spoken_lines(subtitle)
    if all(line.start_ms is None for line in lines):
        return ""
    return "".join(f"[{_clock(line.start_ms)}] {line.text}\n" for line in lines)


def spoken_lines(subtitle: str) -> list[SpokenLine]:
    said: list[SpokenLine] = []
    for cue in _cues(subtitle.lstrip("\ufeff").splitlines()):
        for rank, text in enumerate(cue.lines):
            repeated = bool(said) and text == said[-1].text
            carried = cue.scrolls or (rank == 0 and len(cue.lines) > 1)
            if not repeated or (_has_number(text) and not carried):
                said.append(SpokenLine(cue.start_ms, text))
    return said


def _cues(raw_lines: list[str]) -> Iterator[Cue]:
    cue = Cue()
    for raw_line, following in zip(raw_lines, [*raw_lines[1:], ""], strict=True):
        if found := TIMESTAMP_RE.match(raw_line.strip()):
            yield cue
            cue = Cue(_milliseconds(found.groups()[:4]), _milliseconds(found.groups()[4:]))
        elif not raw_line:
            yield cue
            cue = Cue()
        elif not _is_cue_number(raw_line, following):
            cue.lines += _spoken(raw_line, inside=cue.start_ms is not None)
    yield cue


def _is_cue_number(raw_line: str, following: str) -> bool:
    return raw_line.strip().isdigit() and bool(TIMESTAMP_RE.match(following.strip()))


def _spoken(raw_line: str, *, inside: bool) -> list[str]:
    line = raw_line.strip()
    if not inside and (line.upper() == "WEBVTT" or line.startswith(NOT_SPOKEN)):
        return []
    text = re.sub(r"\s+", " ", html.unescape(TAG_RE.sub("", line))).strip()
    return [text] if text else []


def _has_number(text: str) -> bool:
    return any(sign.isdigit() for sign in text)


def _milliseconds(parts: tuple[str | None, ...]) -> int:
    hours, minutes, seconds, thousandths = (int(part or 0) for part in parts)
    return ((hours * 60 + minutes) * 60 + seconds) * 1000 + thousandths


def _clock(start_ms: int | None) -> str:
    seconds = (start_ms or 0) // 1000
    return f"{seconds // 3600:02}:{seconds // 60 % 60:02}:{seconds % 60:02}"
