"""Vérifier les multiplications écrites dans la page."""

from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

ARITHMETIC_RE = re.compile(
    r"(?P<left>[+\-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*"
    r"(?P<operator>[xX×*])\s*"
    r"(?P<right>[+\-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*"
    r"=\s*(?P<result>[+\-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+))"
)


def check_arithmetic_expressions(text: str) -> list[str]:
    """Verify explicit multiplication equalities visible in extracted text."""
    alerts: list[str] = []
    for match in ARITHMETIC_RE.finditer(text):
        try:
            left = parse_decimal(match.group("left"))
            right = parse_decimal(match.group("right"))
            observed = parse_decimal(match.group("result"))
        except InvalidOperation:
            continue
        expected = left * right
        precision = max(0, -int(observed.as_tuple().exponent))
        tolerance = Decimal("1").scaleb(-precision) / 2
        if abs(expected - observed) > tolerance:
            alerts.append("arithmetic_check_failed")
    return sorted(set(alerts))


def parse_decimal(value: str) -> Decimal:
    return Decimal(value.replace("−", "-").replace(",", ".").replace(" ", ""))
