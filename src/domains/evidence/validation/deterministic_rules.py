"""Contrôles sans IA : colonnes, formules, calculs."""

from __future__ import annotations

from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, ElementType, ReviewStatus
from src.domains.evidence.validation.arithmetic_rules import check_arithmetic_expressions

BLOCKING_ALERTS = {"column_shift_risk", "arithmetic_check_failed"}
FORMULA_READINGS = ("latex_candidate", "plain_text_candidate", "formula")


def run_deterministic_checks(element: DetectedElement) -> list[str]:
    """Apply conservative structural and arithmetic checks in place."""
    found = [*_structure_alerts(element), *check_arithmetic_expressions(element.raw_text)]
    alerts = sorted(set(found))
    element.alerts.extend(alert for alert in alerts if alert not in element.alerts)
    if BLOCKING_ALERTS.intersection(alerts):
        element.status = ReviewStatus.BLOCKED
    return alerts


def _structure_alerts(element: DetectedElement) -> list[str]:
    if element.element_type == ElementType.TABLE:
        return _table_alerts(element.extraction_candidate)
    if element.element_type == ElementType.FORMULA:
        read = any(element.extraction_candidate.get(key) for key in FORMULA_READINGS)
        return [] if read else ["formula_structure_ambiguous"]
    return []


def _table_alerts(candidate: dict[str, Any]) -> list[str]:
    columns, rows = candidate.get("columns"), candidate.get("rows")
    if isinstance(columns, int) and isinstance(rows, list):
        shifted = any(not isinstance(row, list) or len(row) != columns for row in rows)
        return ["column_shift_risk"] if shifted else []
    return ["table_structure_missing"] if candidate and "raw_ocr" not in candidate else []
