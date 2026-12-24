"""Une correction humaine est-elle recevable ?"""

from __future__ import annotations

import copy
from datetime import datetime
from pathlib import Path
from typing import Any

from src.storage.json_repository import sha256_file

APPROVE_DECISION = "approve_corrected_structure"


KEEP_BLOCKED_DECISION = "keep_blocked"


ALLOWED_DECISIONS = {APPROVE_DECISION, KEEP_BLOCKED_DECISION}


def validate_review(sidecar: dict[str, Any], review: dict[str, Any], review_path: Path) -> None:
    required = {
        "schema_version",
        "review_id",
        "document_sha256",
        "element_id",
        "reviewer",
        "decision",
        "evidence_files",
        "reviewed_at",
    }
    missing = sorted(required.difference(review))
    if missing:
        raise ValueError(f"Human review is missing fields: {', '.join(missing)}")
    if review["schema_version"] != "1.0":
        raise ValueError("Unsupported human review schema version")
    if review["decision"] not in ALLOWED_DECISIONS:
        raise ValueError(
            f"decision must be one of {sorted(ALLOWED_DECISIONS)}; pending cannot be applied"
        )
    reviewer = review["reviewer"]
    if not isinstance(reviewer, dict) or reviewer.get("type") != "human":
        raise ValueError("Only an explicit human review can promote critical content")
    if not str(reviewer.get("name", "")).strip():
        raise ValueError("reviewer.name is required")
    if not str(review["review_id"]).strip():
        raise ValueError("review_id is required")
    if review["document_sha256"] != sidecar.get("manifest", {}).get("sha256"):
        raise ValueError("Human review and sidecar refer to different PDF hashes")
    find_unique_element(sidecar, str(review["element_id"]))
    if review["decision"] == APPROVE_DECISION:
        structure = review.get("corrected_structure")
        if not isinstance(structure, dict) or not structure:
            raise ValueError("An approved review requires a non-empty corrected_structure")
    reviewed_at = str(review["reviewed_at"])
    try:
        datetime.fromisoformat(reviewed_at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("reviewed_at must be an ISO-8601 timestamp") from exc
    evidence_files = review["evidence_files"]
    if not isinstance(evidence_files, list) or not evidence_files:
        raise ValueError("At least one evidence file is required")
    for raw_path in evidence_files:
        evidence_path = Path(str(raw_path)).expanduser()
        if not evidence_path.is_absolute():
            evidence_path = review_path.parent / evidence_path
        if not evidence_path.is_file():
            raise ValueError(f"Evidence file does not exist: {evidence_path}")
    _validate_source_pdf(sidecar)


def _validate_source_pdf(sidecar: dict[str, Any]) -> None:
    manifest = sidecar.get("manifest", {})
    source_file = Path(str(manifest.get("source_file", ""))).expanduser()
    expected_sha = str(manifest.get("sha256", ""))
    if not source_file.is_file():
        raise ValueError(f"Source PDF is unavailable: {source_file}")
    if sha256_file(source_file) != expected_sha:
        raise ValueError("Source PDF hash no longer matches the sidecar manifest")


def find_unique_element(sidecar: dict[str, Any], element_id: str) -> dict[str, Any]:
    matches = [
        element
        for element in sidecar.get("elements", [])
        if isinstance(element, dict) and element.get("element_id") == element_id
    ]
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one element {element_id}, found {len(matches)}")
    return matches[0]


def new_review_record(review: dict[str, Any], review_path: Path) -> dict[str, Any]:
    return {
        "review_id": review["review_id"],
        "reviewer": copy.deepcopy(review["reviewer"]),
        "decision": review["decision"],
        "reviewed_at": review["reviewed_at"],
        "notes": review.get("notes", ""),
        "evidence_files": copy.deepcopy(review["evidence_files"]),
        "review_file": str(review_path.resolve()),
        "review_file_sha256": sha256_file(review_path),
    }


def contains_quantitative_table(structure: dict[str, Any]) -> bool:
    content = structure.get("content", [])
    return any(
        isinstance(item, dict)
        and item.get("type") == "table"
        and isinstance(item.get("data"), list)
        for item in content
    ) or (isinstance(structure.get("columns"), list) and isinstance(structure.get("rows"), list))
