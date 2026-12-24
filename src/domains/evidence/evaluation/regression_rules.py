"""Chaque cas difficile G01 à G19 a-t-il son test ?"""

from __future__ import annotations

from typing import Any

EXPECTED_CASES = {
    "G01": "native_text_clean",
    "G02": "scan_clean",
    "G03": "scan_skewed",
    "G04": "low_contrast",
    "G05": "rotated_table",
    "G06": "multi_level_headers",
    "G07": "signed_decimals",
    "G08": "fractions",
    "G09": "formulas",
    "G10": "payoff_diagram",
    "G11": "multi_series_chart",
    "G12": "external_annotations",
    "G13": "page_number_mismatch",
    "G14": "table_continued",
    "G15": "figure_caption_on_previous_page",
    "G16": "gemini_api_failure",
    "G17": "gemini_invalid_json",
    "G18": "gemini_ocr_disagreement",
    "G19": "codex_media_unavailable",
}


EXPECTED = set(EXPECTED_CASES)
Case = dict[str, Any]


def evaluate_regression_manifest(manifest: dict[str, Any]) -> dict[str, Any]:
    rows = manifest.get("cases")
    if not isinstance(rows, list):
        raise ValueError("Regression manifest cases must be a list.")
    observed, errors = _observed_cases(rows)
    for case_id, difficulty in EXPECTED_CASES.items():
        errors += [f"{problem}:{case_id}" for problem in _problems(observed, case_id, difficulty)]
    errors += [f"unexpected_case:{case_id}" for case_id in sorted(set(observed) - EXPECTED)]
    real_cases = sorted(case_id for case_id, row in observed.items() if _has_real_source(row))
    covered = EXPECTED - {error.rsplit(":", 1)[-1] for error in errors}
    return {
        "schema_version": "1.0",
        "status": "fail" if errors else "pass",
        "cases_expected": len(EXPECTED),
        "cases_covered": len(covered),
        "synthetic_regression_coverage": len(covered) / len(EXPECTED),
        "real_source_cases": real_cases,
        "real_source_coverage": len(real_cases) / len(EXPECTED),
        "errors": errors,
        "important_note": (
            "Synthetic regression coverage proves guardrail behavior. It does not replace "
            "real-page golden annotations or human validation of quantitative values."
        ),
    }


def _observed_cases(rows: list[Any]) -> tuple[dict[str, Case], list[str]]:
    observed: dict[str, Case] = {}
    errors: list[str] = []
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            errors.append("invalid_case_row")
            continue
        if row["id"] in observed:
            errors.append(f"duplicate_case:{row['id']}")
        observed[row["id"]] = row
    return observed, errors


def _problems(observed: dict[str, Case], case_id: str, difficulty: str) -> list[str]:
    row = observed.get(case_id)
    if row is None:
        return ["missing_case"]
    checks = {
        "difficulty_mismatch": row.get("difficulty") == difficulty,
        "not_covered": row.get("status") == "covered",
        "missing_tests": _names_tests(row.get("tests")),
    }
    return [problem for problem, passed in checks.items() if not passed]


def _names_tests(tests: Any) -> bool:
    return isinstance(tests, list) and bool(tests) and all(isinstance(v, str) for v in tests)


def _has_real_source(row: Case) -> bool:
    return isinstance(row.get("real_annotations"), list) and bool(row["real_annotations"])
