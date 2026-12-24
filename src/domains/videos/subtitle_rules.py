"""Des sous-titres au texte."""

from __future__ import annotations

import html
import re

TIMESTAMP_RE = re.compile(r"^\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s+-->\s+\d{1,2}:\d{2}:\d{2}[,.]\d{3}")


WEBVTT_TIMESTAMP_RE = re.compile(
    r"^\d{2}:\d{2}\.\d{3}\s+-->\s+\d{2}:\d{2}\.\d{3}|"
    r"^\d{1,2}:\d{2}:\d{2}\.\d{3}\s+-->\s+\d{1,2}:\d{2}:\d{2}\.\d{3}"
)


TAG_RE = re.compile(r"<[^>]+>")


def subtitle_to_text(subtitle: str) -> str:
    """Une ligne répétée par le défilement des sous-titres n'est gardée qu'une fois."""
    lines: list[str] = []
    for raw_line in subtitle.splitlines():
        line = raw_line.strip()
        if _is_metadata(line):
            continue
        spoken = html.unescape(TAG_RE.sub("", line)).strip()
        spoken = re.sub(r"\s+", " ", spoken)
        if spoken and spoken != (lines[-1] if lines else None):
            lines.append(spoken)
    return "\n".join(lines).strip() + ("\n" if lines else "")


def _is_metadata(line: str) -> bool:
    if not line or line.isdigit() or line.upper() == "WEBVTT":
        return True
    if TIMESTAMP_RE.match(line) or WEBVTT_TIMESTAMP_RE.match(line):
        return True
    return line.startswith(("NOTE", "STYLE", "REGION"))
