"""Une réponse d'IA mal formée ou une correction douteuse est refusée, avec sa raison."""

from __future__ import annotations

import copy
from pathlib import Path
from typing import Any

import pytest

from src.domains.evidence.resolution.review_rules import validate_review
from src.domains.evidence.resolution.verified_markdown_rules import verified_markdown
from src.domains.evidence.validation.review_schema_rules import validate_visual_review_response
from src.domains.evidence.validation.status_rules import status_after_visual_review
from tests.engine import TOOLS, apply_review
from tests.test_pdf_evidence import _element

DISAGREEMENT = {
    "location": "ligne 1",
    "ocr_value": "1",
    "visual_candidates": [],
    "preferred_candidate": "1",
    "confidence": 0.5,
    "reason": "",
}
ANSWER: dict[str, Any] = {
    "element_id": "e",
    "media_readable": True,
    "observed_type": "table",
    "observed_rotation": 0,
    "structure": {"rows": [["1"]]},
    "disagreements": [DISAGREEMENT],
    "ambiguous_regions": [],
    "missing_context": [],
    "confidence": {"visual_readability": 1, "table_structure": 1, "numeric": 1, "formula": None},
    "recommended_status": "machine_verified_with_visual_check",
}


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ({"inconnu": 1}, "unexpected keys"),
        ({"element_id": "autre"}, "expected 'e'"),
        ({"media_readable": "oui"}, "must be a boolean"),
        ({"disagreements": {}}, "must be a list"),
        ({"observed_type": "chat"}, "observed_type"),
        ({"observed_rotation": 45}, "observed_rotation"),
        ({"structure": []}, "must be an object"),
        ({"missing_context": "non"}, "must be a list"),
        ({"recommended_status": "human_verified"}, "recommended_status"),
        ({"confidence": []}, "confidence must be an object"),
        ({"confidence": {"numeric": 1}}, "contain exactly"),
        ({"confidence": {**ANSWER["confidence"], "numeric": True}}, "number from 0 to 1"),
        ({"confidence": {**ANSWER["confidence"], "numeric": 1.2}}, "number from 0 to 1"),
        ({"disagreements": ["x"]}, r"disagreements\[0\] must be an object"),
        ({"disagreements": [{}]}, "contain exactly"),
        ({"disagreements": [{**DISAGREEMENT, "visual_candidates": 1}]}, "visual_candidates"),
        ({"disagreements": [{**DISAGREEMENT, "confidence": None}]}, "from 0 to 1"),
    ],
)
def test_a_malformed_visual_answer_is_refused(change: dict[str, Any], reason: str) -> None:
    validate_visual_review_response(ANSWER, "e")
    with pytest.raises(ValueError, match=reason):
        validate_visual_review_response({**ANSWER, **change}, "e")


@pytest.mark.parametrize(
    ("change", "status"),
    [
        ({}, "machine_verified_with_visual_check"),
        ({"media_readable": False}, "human_review_required"),
        ({"recommended_status": "blocked"}, "blocked"),
        ({"recommended_status": "human_review_required"}, "human_review_required"),
        ({"recommended_status": "needs_visual_review"}, "needs_visual_review"),
        ({"missing_context": ["page"]}, "needs_visual_review"),
        ({"structure": {}}, "needs_visual_review"),
        ({"confidence": {"numeric": 0.94}}, "needs_visual_review"),
        ({"confidence": {"table_structure": 0.89}}, "needs_visual_review"),
        ({"disagreements": [{**DISAGREEMENT, "ocr_value": "-1"}]}, "blocked"),
        ({"disagreements": [{**DISAGREEMENT, "reason": "decimal"}]}, "blocked"),
        ({"disagreements": [DISAGREEMENT]}, "needs_visual_review"),
    ],
)
def test_every_doubt_lowers_the_status(change: dict[str, Any], status: str) -> None:
    review = {**ANSWER, "disagreements": [], **change}
    assert status_after_visual_review(_element(), review).value == status


SIDECAR: dict[str, Any] = {"manifest": {"sha256": "h"}, "elements": [{"element_id": "e"}]}
REVIEW: dict[str, Any] = {
    "schema_version": "1.0",
    "review_id": "r",
    "document_sha256": "h",
    "element_id": "e",
    "reviewer": {"type": "human", "name": "Lucas"},
    "decision": "approve_corrected_structure",
    "corrected_structure": {"rows": [["1"]]},
    "evidence_files": ["page.png"],
    "reviewed_at": "2026-07-16T12:00:00Z",
}


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ({"schema_version": "2"}, "schema version"),
        ({"decision": "pending"}, "pending cannot be applied"),
        ({"reviewer": {"type": "gemini", "name": "x"}}, "explicit human review"),
        ({"reviewer": {"type": "human", "name": " "}}, "name is required"),
        ({"review_id": " "}, "review_id is required"),
        ({"document_sha256": "autre"}, "different PDF hashes"),
        ({"element_id": "absent"}, "found 0"),
        ({"corrected_structure": {}}, "non-empty"),
        ({"reviewed_at": "hier"}, "ISO-8601"),
        ({"evidence_files": []}, "At least one evidence"),
    ],
)
def test_a_doubtful_human_review_is_refused(change: dict[str, Any], reason: str) -> None:
    validate_review(SIDECAR, REVIEW)
    with pytest.raises(ValueError, match=reason):
        validate_review(SIDECAR, {**REVIEW, **change})
    with pytest.raises(ValueError, match="missing fields: decision"):
        validate_review(SIDECAR, {key: REVIEW[key] for key in REVIEW if key != "decision"})


def test_files_history_and_original_are_protected(tmp_path: Path) -> None:
    source = tmp_path / "livre.pdf"
    source.write_bytes(b"pdf")
    sidecar = copy.deepcopy(SIDECAR)
    sidecar["manifest"] = {"sha256": TOOLS.store.sha256(source), "source_file": str(source)}
    review = {
        **REVIEW,
        "document_sha256": sidecar["manifest"]["sha256"],
        "decision": "keep_blocked",
    }
    sidecar_path = TOOLS.store.write_json(tmp_path / "livre.json", sidecar)
    review_path = TOOLS.store.write_json(tmp_path / "revue.json", review)
    with pytest.raises(ValueError, match="does not exist"):
        apply_review(sidecar_path, review_path)
    (tmp_path / "page.png").write_bytes(b"image")
    with pytest.raises(ValueError, match="overwrite the original"):
        apply_review(sidecar_path, review_path, output_sidecar=sidecar_path)

    resolved, markdown = apply_review(sidecar_path, review_path)

    assert resolved.name == "livre.resolved.json"
    assert TOOLS.store.read_json(resolved)["elements"][0]["status"] == "blocked"
    assert "Aucun élément" in markdown.read_text(encoding="utf-8")
    with pytest.raises(ValueError, match="already been applied"):
        apply_review(resolved, review_path)
    source.write_bytes(b"autre")
    with pytest.raises(ValueError, match="no longer matches"):
        apply_review(sidecar_path, review_path)
    source.unlink()
    with pytest.raises(ValueError, match="unavailable"):
        apply_review(sidecar_path, review_path)


@pytest.mark.parametrize(
    ("structure", "shown"),
    [
        ({"columns": ["a|b"], "rows": [["1\n2"], "ignoré"]}, "| a\\|b |\n| --- |\n| 1<br>2 |"),
        ({"content": [{"type": "text_block", "text": "Vu"}, 3, {"type": "autre"}]}, "Vu"),
        ({"content": [{"type": "table", "headers": [], "data": []}]}, '"headers": []'),
        (["liste"], '"liste"'),
        ({"autre": 1}, '"autre": 1'),
        ({"caption": "Table 1", "columns": ["a", "b"], "rows": [["1"]]}, "**Table 1**"),
    ],
)
def test_verified_content_is_shown_whatever_its_shape(structure: Any, shown: str) -> None:
    element = {
        "element_id": "e",
        "status": "human_verified",
        "canonical_extraction": {"structure": structure},
    }
    text = verified_markdown({"elements": [element, "bruit", {"element_id": "f"}]})
    assert shown in text
    assert "- `f` — `unknown`" in text
