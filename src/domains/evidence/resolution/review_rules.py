"""Une correction humaine est-elle recevable ?"""

from __future__ import annotations

import copy
from datetime import datetime
from pathlib import Path
from typing import Any

APPROVE_DECISION = "approve_corrected_structure"


KEEP_BLOCKED_DECISION = "keep_blocked"


REQUIRED_FIELDS = {
    "schema_version",
    "review_id",
    "document_sha256",
    "element_id",
    "reviewer",
    "decision",
    "evidence_files",
    "reviewed_at",
}
Review = dict[str, Any]
ALLOWED_DECISIONS = {APPROVE_DECISION, KEEP_BLOCKED_DECISION}


def validate_review(sidecar: dict[str, Any], review: Review) -> None:
    """La forme et l'auteur. L'existence des preuves et du PDF se vérifie sur le disque."""
    missing = sorted(REQUIRED_FIELDS.difference(review))
    if missing:
        raise ValueError(f"Human review is missing fields: {', '.join(missing)}")
    if review["schema_version"] != "1.0":
        raise ValueError("Unsupported human review schema version")
    if review["decision"] not in ALLOWED_DECISIONS:
        raise ValueError(
            f"decision must be one of {sorted(ALLOWED_DECISIONS)}; pending cannot be applied"
        )
    _require_human(review["reviewer"])
    if not str(review["review_id"]).strip():
        raise ValueError("review_id is required")
    if review["document_sha256"] != sidecar.get("manifest", {}).get("sha256"):
        raise ValueError("Human review and sidecar refer to different PDF hashes")
    find_unique_element(sidecar, str(review["element_id"]))
    _require_correction(review)
    _require_date(str(review["reviewed_at"]))
    evidence_files = review["evidence_files"]
    if not isinstance(evidence_files, list) or not evidence_files:
        raise ValueError("At least one evidence file is required")


def _require_human(reviewer: Any) -> None:
    if not isinstance(reviewer, dict) or reviewer.get("type") != "human":
        raise ValueError("Only an explicit human review can promote critical content")
    if not str(reviewer.get("name", "")).strip():
        raise ValueError("reviewer.name is required")


def _require_correction(review: Review) -> None:
    structure = review.get("corrected_structure")
    if review["decision"] == APPROVE_DECISION and not (isinstance(structure, dict) and structure):
        raise ValueError("An approved review requires a non-empty corrected_structure")


def _require_date(value: str) -> None:
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("reviewed_at must be an ISO-8601 timestamp") from exc


def find_unique_element(sidecar: dict[str, Any], element_id: str) -> dict[str, Any]:
    matches = [
        element
        for element in sidecar.get("elements", [])
        if isinstance(element, dict) and element.get("element_id") == element_id
    ]
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one element {element_id}, found {len(matches)}")
    return matches[0]


def new_review_record(review: Review, review_path: Path, review_sha256: str) -> dict[str, Any]:
    return {
        "review_id": review["review_id"],
        "reviewer": copy.deepcopy(review["reviewer"]),
        "decision": review["decision"],
        "reviewed_at": review["reviewed_at"],
        "notes": review.get("notes", ""),
        "evidence_files": copy.deepcopy(review["evidence_files"]),
        "review_file": str(review_path.resolve()),
        "review_file_sha256": review_sha256,
    }


def contains_quantitative_table(structure: dict[str, Any]) -> bool:
    content = structure.get("content", [])
    return any(
        isinstance(item, dict)
        and item.get("type") == "table"
        and isinstance(item.get("data"), list)
        for item in content
    ) or (isinstance(structure.get("columns"), list) and isinstance(structure.get("rows"), list))
