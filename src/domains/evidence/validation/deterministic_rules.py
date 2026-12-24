"""Contrôles sans IA : colonnes, formules, calculs."""

from __future__ import annotations

from src.domains.evidence.evidence_contract import DetectedElement, ElementType, ReviewStatus
from src.domains.evidence.validation.arithmetic_rules import check_arithmetic_expressions


def run_deterministic_checks(element: DetectedElement) -> list[str]:
    """Apply conservative structural and arithmetic checks in place."""
    alerts: list[str] = []
    if element.element_type == ElementType.TABLE:
        candidate = element.extraction_candidate
        columns = candidate.get("columns")
        rows = candidate.get("rows")
        if isinstance(columns, int) and isinstance(rows, list):
            if any(not isinstance(row, list) or len(row) != columns for row in rows):
                alerts.append("column_shift_risk")
        elif candidate and "raw_ocr" not in candidate:
            alerts.append("table_structure_missing")
    if element.element_type == ElementType.FORMULA:
        candidate = element.extraction_candidate
        if not any(
            candidate.get(key) for key in ("latex_candidate", "plain_text_candidate", "formula")
        ):
            alerts.append("formula_structure_ambiguous")

    alerts.extend(check_arithmetic_expressions(element.raw_text))
    alerts = sorted(set(alerts))
    for alert in alerts:
        if alert not in element.alerts:
            element.alerts.append(alert)
    if any(alert in {"column_shift_risk", "arithmetic_check_failed"} for alert in alerts):
        element.status = ReviewStatus.BLOCKED
    return alerts
