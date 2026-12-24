"""Passer la main à une personne ou à Codex, sans toucher à la transcription."""

from __future__ import annotations

import shlex
from pathlib import Path
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, ReviewStatus
from src.domains.evidence.ports_contract import EvidenceStore


def record_codex_visual_fallback(
    store: EvidenceStore,
    packet: Path,
    *,
    element_id: str,
    media_available: bool,
    disagreements: list[dict[str, Any]] | None = None,
    ambiguous_regions: list[dict[str, Any]] | None = None,
) -> Path:
    """Record the local visual fallback without touching the transcription."""
    disagreements = disagreements or []
    ambiguous_regions = ambiguous_regions or []
    evidence_opened = media_available and all(
        store.exists(packet / name)
        for name in ("full_page_original.png", "element_crop_normalized.png")
    )
    if not evidence_opened:
        status = ReviewStatus.HUMAN_REVIEW_REQUIRED
        reason = "codex_media_unavailable"
    elif disagreements or ambiguous_regions:
        status = ReviewStatus.HUMAN_REVIEW_REQUIRED
        reason = "codex_visual_ambiguity_persists"
    else:
        # A model-only agreement is useful review evidence, not human truth.
        status = ReviewStatus.MACHINE_REVIEWED
        reason = "codex_visual_evidence_readable"
    return store.write_json(
        packet / "codex_fallback_review.json",
        {
            "schema_version": "1.0",
            "reviewer": "codex_visual_fallback",
            "element_id": element_id,
            "evidence_opened": evidence_opened,
            "disagreements": disagreements,
            "ambiguous_regions": ambiguous_regions,
            "recommended_status": status.value,
            "reason": reason,
        },
    )


def write_fallback_request(
    store: EvidenceStore,
    packet: Path,
    pdf_path: Path,
    element: DetectedElement,
    *,
    reason: str,
) -> Path:
    """Persist a deterministic hand-off for Codex or a human visual reviewer."""
    return store.write_json(
        packet / "fallback_request.json",
        {
            "schema_version": "1.0",
            "element_id": element.element_id,
            "reason": reason,
            "recommended_status": element.status.value,
            "evidence_files": {
                "full_page": str(packet / "full_page_original.png"),
                "normalized_crop": str(packet / "element_crop_normalized.png"),
                "ocr": str(packet / "ocr_text.txt"),
                "candidate": str(packet / "extraction_candidate.json"),
            },
            "inspection_command": (
                "./pdf-evidence inspect "
                f"{shlex.quote(str(pdf_path))} "
                f"--pdf-page {element.page.pdf_page_number} "
                f"--element-id {shlex.quote(element.element_id)} "
                "--dpi 450 --include-context --open-images"
            ),
            "codex_instruction": (
                "Inspect the exact evidence files, list only visible divergences and ambiguity, "
                "and write a separate review JSON. Do not edit the transcription."
            ),
        },
    )
