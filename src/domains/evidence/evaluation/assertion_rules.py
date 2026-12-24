"""Comparer une valeur attendue au contenu visible."""

from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

NUMBER_TOKEN_RE = re.compile(
    r"(?<![A-Za-z0-9_.])[+$\-−]?\s*(?:\d{1,3}(?:[ ,]\d{3})+(?:[.,]\d+)?|"
    r"\d+(?:[.,]\d+)?|[.,]\d+|\d+\s*/\s*\d+)(?![A-Za-z0-9_.])"
)


def evaluate_assertion(element: dict[str, Any], assertion: dict[str, Any]) -> tuple[bool, Any]:
    kind = assertion.get("kind")
    if kind == "element_present":
        return True, element.get("element_id")
    if kind == "data_digitized":
        observed = element.get("data_digitized")
        return observed is assertion.get("expected"), observed
    if kind == "text_contains":
        observed = _element_content_text(element)
        expected = str(assertion.get("expected", ""))
        return expected.casefold() in observed.casefold(), observed[:240]
    if kind == "quantitative_token":
        observed_tokens = list(_quantitative_tokens(_element_content_text(element)))
        aliases = [str(assertion.get("expected", ""))] + [
            str(value) for value in assertion.get("aliases", [])
        ]
        expected_tokens = {_canonical_number_token(value) for value in aliases}
        expected_tokens.discard("")
        return bool(expected_tokens.intersection(observed_tokens)), observed_tokens
    raise ValueError(f"Unknown golden assertion kind: {kind}")


def _flatten_text(value: Any) -> str:
    parts: list[str] = []

    def visit(item: Any) -> None:
        if isinstance(item, dict):
            for key, child in item.items():
                if key not in {"bbox", "confidence"}:
                    visit(child)
        elif isinstance(item, list):
            for child in item:
                visit(child)
        elif isinstance(item, (str, int, float)) and not isinstance(item, bool):
            parts.append(str(item))

    visit(value)
    return "\n".join(parts)


def _element_content_text(element: dict[str, Any]) -> str:
    """Flatten only visible/candidate content, never identifiers or pagination.

    Page numbers and element identifiers contain many zeroes. Including them in
    the token stream could make a missing ``Delta 0`` look correct even when the
    actual figure contents were never extracted.

    Once a human-approved canonical extraction exists, it becomes the only
    content scored. Raw OCR and Gemini candidates remain auditable in the
    sidecar but cannot reintroduce a wrong sign into the validated value stream.
    """
    canonical = element.get("canonical_extraction")
    if element.get("status") == "human_verified" and isinstance(canonical, dict):
        return _flatten_text(canonical.get("structure"))
    return _flatten_text(
        {
            "raw_text": element.get("raw_text"),
            "extraction_candidate": element.get("extraction_candidate"),
            "visual_review": element.get("visual_review"),
        }
    )


def _quantitative_tokens(text: str) -> Iterable[str]:
    for match in NUMBER_TOKEN_RE.finditer(text.replace("−", "-")):
        token = _canonical_number_token(match.group(0))
        if token:
            yield token


def _canonical_number_token(value: str) -> str:
    token = value.strip().replace("−", "-").replace(" ", "")
    token = re.sub(r"(?<=\d),(?=\d{3}(?:\D|$))", "", token)
    token = token.replace(",", ".")
    if token.startswith("$-"):
        token = "-$" + token[2:]
    return token
