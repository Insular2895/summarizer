"""Appliquer une correction humaine dans un nouveau fichier. L'original n'est jamais modifié."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

from src.domains.evidence.ports_contract import EvidenceStore
from src.domains.evidence.resolution.review_rules import (
    APPROVE_DECISION,
    Review,
    contains_quantitative_table,
    find_unique_element,
    new_review_record,
    validate_review,
)
from src.domains.evidence.resolution.verified_markdown_rules import verified_markdown

SIDECAR_SUFFIX = ".sidecar.json"


def apply_human_review(
    store: EvidenceStore,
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
    sidecar, review = store.read_json(sidecar_path), store.read_json(review_path)
    validate_review(sidecar, review)
    _require_files(store, sidecar, review, review_path)
    target = output_sidecar or _beside(sidecar_path, ".resolved.sidecar.json", ".resolved.json")
    if target.resolve() == sidecar_path.resolve():
        raise ValueError("Refusing to overwrite the original sidecar")

    resolved = copy.deepcopy(sidecar)
    element = find_unique_element(resolved, str(review["element_id"]))
    _add_to_history(element, new_review_record(review, review_path, store.sha256(review_path)))
    _decide(element, review)
    resolved["resolution"] = {
        "source_sidecar": str(sidecar_path.resolve()),
        "review_files": [str(review_path.resolve())],
        "canonical_policy": "explicit_human_review_only",
    }
    markdown = output_markdown or _beside(sidecar_path, ".verified.md", ".verified.md")
    store.write_json(target, resolved)
    store.write_text(markdown, verified_markdown(resolved))
    return target, markdown


def create_human_review_template(
    store: EvidenceStore,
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
    sidecar = store.read_json(sidecar_path)
    element = find_unique_element(sidecar, element_id)
    reading = element.get("visual_review")
    if visual_review_path is not None:
        reading = store.read_json(visual_review_path)
    template = {
        "schema_version": "1.0",
        "review_id": f"review-{element_id}",
        "document_sha256": sidecar.get("manifest", {}).get("sha256"),
        "element_id": element_id,
        "reviewer": {"type": "human", "name": ""},
        "decision": "pending",
        "corrected_structure": reading.get("structure", {}) if isinstance(reading, dict) else {},
        "corrected_page": copy.deepcopy(element.get("page", {})),
        "evidence_files": [str(visual_review_path.resolve())] if visual_review_path else [],
        "notes": "Inspect every sign, decimal, row and column before approval.",
        "reviewed_at": "",
    }
    return store.write_json(output, template)


def _require_files(
    store: EvidenceStore, sidecar: dict[str, Any], review: Review, review_path: Path
) -> None:
    for raw_path in review["evidence_files"]:
        evidence = Path(str(raw_path)).expanduser()
        if not evidence.is_absolute():
            evidence = review_path.parent / evidence
        if not store.exists(evidence):
            raise ValueError(f"Evidence file does not exist: {evidence}")
    manifest = sidecar.get("manifest", {})
    source = Path(str(manifest.get("source_file", ""))).expanduser()
    if not store.exists(source):
        raise ValueError(f"Source PDF is unavailable: {source}")
    if store.sha256(source) != str(manifest.get("sha256", "")):
        raise ValueError("Source PDF hash no longer matches the sidecar manifest")


def _add_to_history(element: dict[str, Any], record: dict[str, Any]) -> None:
    history = element.setdefault("review_history", [])
    if not isinstance(history, list):
        raise ValueError("element.review_history must be a list")
    if any(item.get("review_id") == record["review_id"] for item in history):
        raise ValueError(f"Review {record['review_id']} has already been applied")
    history.append(record)


def _decide(element: dict[str, Any], review: Review) -> None:
    if review["decision"] != APPROVE_DECISION:
        element.pop("canonical_extraction", None)
        element["status"] = "blocked"
        return
    structure = copy.deepcopy(review["corrected_structure"])
    canonical = {
        "status": "human_verified",
        "source": "explicit_human_review",
        "review_id": review["review_id"],
        "reviewed_at": review["reviewed_at"],
        "structure": structure,
    }
    if isinstance(review.get("corrected_page"), dict):
        canonical["page"] = copy.deepcopy(review["corrected_page"])
    element["canonical_extraction"] = canonical
    element["status"] = "human_verified"
    element["data_digitized"] = contains_quantitative_table(structure)


def _beside(sidecar: Path, suffix: str, other: str) -> Path:
    """`other` : le fichier d'origine ne porte pas l'extension habituelle."""
    if sidecar.name.endswith(SIDECAR_SUFFIX):
        return sidecar.with_name(sidecar.name.removesuffix(SIDECAR_SUFFIX) + suffix)
    return sidecar.with_name(sidecar.stem + other)
