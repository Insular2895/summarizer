"""Mesurer les erreurs dangereuses contre des références écrites par une personne."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from src.domains.evidence.evaluation.scoring_rules import (
    ALERTED,
    DANGEROUS,
    MISSING,
    TRUSTED,
    Score,
    score_case,
)


@dataclass(frozen=True)
class GoldenAnnotation:
    path: Path
    payload: dict[str, Any]


def evaluate_sidecar(
    sidecar: dict[str, Any], annotations: Iterable[GoldenAnnotation]
) -> dict[str, Any]:
    """Measure dangerous silent errors against human-authored references.

    The metric deliberately separates safety from coverage. Blocking an
    uncertain value is safe, but it is not the same as extracting it correctly.
    """
    annotation = _matching(annotations, str(sidecar.get("manifest", {}).get("sha256", "")))
    if annotation is None:
        return _not_applicable("no_matching_annotation")
    analyzed = int(sidecar.get("pages_analyzed", 0))
    cases = [
        case
        for case in annotation.payload.get("cases", [])
        if int(case.get("pdf_page_number", 0)) <= analyzed
    ]
    if not cases:
        return _not_applicable("annotations_outside_page_range", annotation.path)
    elements = [value for value in sidecar.get("elements", []) if isinstance(value, dict)]
    score = Score()
    for case in cases:
        score_case(score, elements, case)
    return _report(score, annotation.path)


def _matching(annotations: Iterable[GoldenAnnotation], sha256: str) -> GoldenAnnotation | None:
    if not sha256:
        return None
    return next((item for item in annotations if item.payload.get("source_sha256") == sha256), None)


def _report(score: Score, annotation: Path) -> dict[str, Any]:
    total, trusted = score.total, score.classes[TRUSTED]
    return {
        "golden_annotation": str(annotation),
        "golden_cases_evaluated": len(score.cases),
        "critical_assertions_total": total,
        "critical_assertions_correct": score.correct,
        "critical_assertions_missing_or_wrong": total - score.correct,
        "critical_assertions_trusted": trusted,
        "trusted_coverage": _ratio(trusted, total),
        "dangerous_quantitative_errors_accepted_without_alert": score.dangerous_quantities,
        "dangerous_acceptance_rate": _ratio(score.dangerous_quantities, total),
        "unsafe_assertions_accepted_without_alert": score.classes[DANGEROUS],
        "alerted_errors_or_omissions": score.classes[ALERTED],
        "critical_elements_missing_without_alert": score.critical_elements_missing,
        "dangerous_error_metric_status": _metric_status(score),
        "golden_case_results": score.cases,
    }


def _metric_status(score: Score) -> str:
    if score.classes[DANGEROUS] or score.critical_elements_missing:
        return "fail"
    if score.classes[MISSING] or score.classes[TRUSTED] < score.total:
        return "safe_but_incomplete"
    return "pass"


def _ratio(numerator: int, denominator: int) -> float | None:
    return round(numerator / denominator, 6) if denominator else None


def _not_applicable(reason: str, annotation: Path | None = None) -> dict[str, Any]:
    return {
        "golden_annotation": str(annotation) if annotation else None,
        "golden_cases_evaluated": 0,
        "critical_assertions_total": 0,
        "critical_assertions_correct": 0,
        "critical_assertions_missing_or_wrong": 0,
        "critical_assertions_trusted": 0,
        "trusted_coverage": None,
        "dangerous_quantitative_errors_accepted_without_alert": None,
        "dangerous_acceptance_rate": None,
        "unsafe_assertions_accepted_without_alert": None,
        "alerted_errors_or_omissions": 0,
        "critical_elements_missing_without_alert": 0,
        "dangerous_error_metric_status": f"not_applicable_{reason}",
        "golden_case_results": [],
    }
