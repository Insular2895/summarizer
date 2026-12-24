"""Les motifs reconnus dans le texte d'une page."""

from __future__ import annotations

import re

CAPTION_RE = re.compile(
    r"^\s*(?P<kind>figur[eé]|fig\.?|table)\s+(?P<number>\d+(?:[-.]\d+)?)",
    re.I,
)


CONTINUED_RE = re.compile(r"\bcontinued\b|\(\s*cont(?:inued)?\.?\s*\)", re.I)


CAPTION_REFERENCE_RE = re.compile(
    r"^\s*(?:shows?|illustrates?|depicts?|demonstrates?|compares?|summarizes?|"
    r"is\s+shown|can\s+be\s+seen)\b",
    re.I,
)


FORMULA_RE = re.compile(r"[∑∫√≈≤≥∞]|(?:\b[A-Za-z][A-Za-z0-9_]*\s*=\s*[^\n]{2,})")


GREEK_VALUE_RE = re.compile(r"^\s*(?:delta|gamma|theta|vega|rho)\s*=", re.I)


PAYOFF_RE = re.compile(r"\b(profit|loss|payoff|break[- ]?even)\b", re.I)


PL_DIAGRAM_RE = re.compile(r"\bp\s*&\s*/?\s*\(?\s*l\s*\)?\b", re.I)


CHART_RE = re.compile(r"\b(volatility|delta|gamma|theta|vega|rho)\s+vs\.?\b", re.I)


PRINTED_PAGE_RE = re.compile(r"^\s*(\d{1,4})\s*$")


NUMBER_RE = re.compile(r"(?<!\w)[+\-−]?\s*(?:\d+(?:[.,]\d+)?|[.,]\d+|\d+\s*/\s*\d+)")


INTENTIONALLY_BLANK_RE = re.compile(
    r"^\s*(?:this\s+page\s+(?:is\s+)?(?:intentionally\s+)?(?:left\s+)?blank|"
    r"page\s+intentionally\s+left\s+blank)\s*[.!]?\s*$",
    re.I,
)
