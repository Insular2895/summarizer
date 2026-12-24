"""Appliquer une correction humaine dans un nouveau fichier."""

from __future__ import annotations

import copy
from pathlib import Path

from src.domains.evidence.resolution.review_rules import (
    APPROVE_DECISION,
    contains_quantitative_table,
    find_unique_element,
    new_review_record,
    validate_review,
)
from src.domains.evidence.resolution.verified_markdown_rules import write_verified_markdown
from src.storage.json_repository import read_json, write_json


def apply_human_review(
    sidecar_path: Path,
    review_path: Path,
    *,
    output_sidecar: Path | None = None,
    output_markdown: Path | None = None,
) -> tuple[Path, Path]:
    """Apply one explicit human review to a new canonical sidecar and Markdown view.

    Raw OCR, the extraction candidate and Gemini's visual review are never replaced.
    The approved reading is added under ``canonical_extraction`` with its provenance.
    """
    sidecar = read_json(sidecar_path)
    review = read_json(review_path)
    validate_review(sidecar, review, review_path)

    resolved = copy.deepcopy(sidecar)
    element = find_unique_element(resolved, str(review["element_id"]))
    review_record = new_review_record(review, review_path)
    history = element.setdefault("review_history", [])
    if not isinstance(history, list):
        raise ValueError("element.review_history must be a list")
    if any(item.get("review_id") == review["review_id"] for item in history):
        raise ValueError(f"Review {review['review_id']} has already been applied")
    history.append(review_record)

    if review["decision"] == APPROVE_DECISION:
        structure = copy.deepcopy(review["corrected_structure"])
        element["canonical_extraction"] = {
            "status": "human_verified",
            "source": "explicit_human_review",
            "review_id": review["review_id"],
            "reviewed_at": review["reviewed_at"],
            "structure": structure,
        }
        if isinstance(review.get("corrected_page"), dict):
            element["canonical_extraction"]["page"] = copy.deepcopy(review["corrected_page"])
        element["status"] = "human_verified"
        element["data_digitized"] = contains_quantitative_table(structure)
    else:
        element.pop("canonical_extraction", None)
        element["status"] = "blocked"

    resolved.setdefault("resolution", {})
    resolved["resolution"] = {
        "source_sidecar": str(sidecar_path.resolve()),
        "review_files": [str(review_path.resolve())],
        "canonical_policy": "explicit_human_review_only",
    }

    if output_sidecar is None:
        output_sidecar = _resolved_sidecar_path(sidecar_path)
    if output_markdown is None:
        output_markdown = _verified_markdown_path(sidecar_path)
    if output_sidecar.resolve() == sidecar_path.resolve():
        raise ValueError("Refusing to overwrite the original sidecar")

    write_json(output_sidecar, resolved)
    write_verified_markdown(output_markdown, resolved)
    return output_sidecar, output_markdown


def create_human_review_template(
    sidecar_path: Path,
    element_id: str,
    *,
    output: Path,
    visual_review_path: Path | None = None,
) -> Path:
    """Create a non-applicable review template from existing visual evidence.

    The template is deliberately left with ``decision=pending``. A human must
    inspect the listed evidence and explicitly approve or block it.
    """
    sidecar = read_json(sidecar_path)
    element = find_unique_element(sidecar, element_id)
    visual_review = (
        read_json(visual_review_path)
        if visual_review_path is not None
        else element.get("visual_review")
    )
    structure = visual_review.get("structure", {}) if isinstance(visual_review, dict) else {}
    evidence_files = [str(visual_review_path.resolve())] if visual_review_path else []
    template = {
        "schema_version": "1.0",
        "review_id": f"review-{element_id}",
        "document_sha256": sidecar.get("manifest", {}).get("sha256"),
        "element_id": element_id,
        "reviewer": {"type": "human", "name": ""},
        "decision": "pending",
        "corrected_structure": structure,
        "corrected_page": copy.deepcopy(element.get("page", {})),
        "evidence_files": evidence_files,
        "notes": "Inspect every sign, decimal, row and column before approval.",
        "reviewed_at": "",
    }
    return write_json(output, template)


def _resolved_sidecar_path(path: Path) -> Path:
    name = path.name
    suffix = ".sidecar.json"
    if name.endswith(suffix):
        return path.with_name(name[: -len(suffix)] + ".resolved.sidecar.json")
    return path.with_name(path.stem + ".resolved.json")


def _verified_markdown_path(path: Path) -> Path:
    name = path.name
    suffix = ".sidecar.json"
    stem = name[: -len(suffix)] if name.endswith(suffix) else path.stem
    return path.with_name(stem + ".verified.md")
