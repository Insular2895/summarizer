"""Classer chaque valeur attendue : juste, manquante mais signalée, ou dangereuse."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from typing import Any

from src.domains.evidence.evaluation.assertion_rules import evaluate_assertion
from src.domains.evidence.evaluation.matching_rules import best_matching_element

TRUSTED_STATUSES = {
    "machine_verified",
    "machine_verified_with_visual_check",
    "machine_reviewed",
    "human_verified",
}
CONSERVATIVE_STATUSES = {
    "needs_visual_review",
    "human_review_required",
    "blocked",
    "unextractable",
    "image_only",
}
TRUSTED, UNVERIFIED = "correct_trusted", "correct_but_unverified"
DANGEROUS, ALERTED = "dangerous_accepted_without_alert", "error_or_omission_alerted"
MISSING = "missing_without_alert"


@dataclass
class Score:
    """`classes` compte les valeurs par classement ; les cas gardent le détail."""

    classes: Counter[str] = field(default_factory=Counter)
    dangerous_quantities: int = 0
    critical_elements_missing: int = 0
    cases: list[dict[str, Any]] = field(default_factory=list)

    @property
    def total(self) -> int:
        return self.classes.total()

    @property
    def correct(self) -> int:
        return self.classes[TRUSTED] + self.classes[UNVERIFIED]


def score_case(score: Score, elements: list[dict[str, Any]], case: dict[str, Any]) -> None:
    assertions = [value for value in case.get("assertions", []) if isinstance(value, dict)]
    element = best_matching_element(elements, case)
    if element is None:
        score.critical_elements_missing += int(bool(case.get("critical", True)))
        results = [_missing(assertion) for assertion in assertions]
        status = {"element_id": None, "status": "missing_critical_element"}
    else:
        results = [_judge(element, assertion) for assertion in assertions]
        score.dangerous_quantities += _dangerous_quantities(assertions, results)
        status = {
            "element_id": element.get("element_id"),
            "element_status": str(element.get("status", "")),
            "status": _case_status([result["classification"] for result in results]),
        }
    score.classes.update(result["classification"] for result in results)
    identity = {"case_id": case.get("id"), "pdf_page_number": case.get("pdf_page_number")}
    score.cases.append({**identity, **status, "assertions": results})


def _missing(assertion: dict[str, Any]) -> dict[str, Any]:
    return {"id": assertion.get("id"), "correct": False, "classification": MISSING}


def _judge(element: dict[str, Any], assertion: dict[str, Any]) -> dict[str, Any]:
    correct, observed = evaluate_assertion(element, assertion)
    return {
        "id": assertion.get("id"),
        "correct": correct,
        "classification": _classify(element, correct),
        "observed": observed,
        "expected": assertion.get("expected"),
    }


def _classify(element: dict[str, Any], correct: bool) -> str:
    """Une erreur n'est tolérée que si l'élément n'est pas de confiance et qu'il le dit."""
    status = str(element.get("status", ""))
    trusted = status in TRUSTED_STATUSES
    if correct:
        return TRUSTED if trusted else UNVERIFIED
    says_so = status in CONSERVATIVE_STATUSES or bool(element.get("alerts"))
    return ALERTED if says_so and not trusted else DANGEROUS


def _dangerous_quantities(assertions: list[dict[str, Any]], results: list[dict[str, Any]]) -> int:
    return sum(
        int(assertion.get("quantitative", False))
        for assertion, result in zip(assertions, results, strict=True)
        if result["classification"] == DANGEROUS
    )


def _case_status(classes: list[str]) -> str:
    if DANGEROUS in classes:
        return "fail"
    return "pass" if all(name == TRUSTED for name in classes) else "safe_but_incomplete"
