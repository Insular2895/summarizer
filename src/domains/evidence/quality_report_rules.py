"""Le compte rendu d'un passage : ce qui a été vu, vérifié, refusé ou laissé à une personne."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, DocumentManifest
from src.domains.evidence.review.tally_contract import ReviewTally


@dataclass
class PassReport:
    """Ce qu'un passage sur le document a accumulé."""

    manifest: DocumentManifest
    pages: int
    elements: list[DetectedElement] = field(default_factory=list)
    ocr_pages: int = 0
    ocr_errors: list[dict[str, Any]] = field(default_factory=list)

    @property
    def status_counts(self) -> dict[str, int]:
        return dict(Counter(element.status.value for element in self.elements))


def quality_report(
    report: PassReport, tally: ReviewTally, *, enabled: bool, available: bool, max_requests: int
) -> dict[str, Any]:
    submitted = tally.attempts if available else 0
    return {
        "schema_version": "2.0",
        "document_id": report.manifest.document_id,
        "source_sha256": report.manifest.sha256,
        "source_immutable": True,
        "pages_analyzed": report.pages,
        "elements_detected": len(report.elements),
        "gemini_calls": tally.requests,
        "gemini_review_attempts": tally.attempts,
        "gemini_successes": tally.successes,
        "gemini_failures": tally.failures,
        "gemini_circuit_open": tally.stopped_because is not None,
        "gemini_circuit_reason": tally.stopped_because,
        "visual_review_enabled": enabled,
        "visual_review_available": available,
        "visual_review_budget": max_requests,
        "visual_review_deferred": len(report.elements) - submitted,
        "ocr_pages": report.ocr_pages,
        "ocr_errors": report.ocr_errors,
        "status_counts": dict(sorted(report.status_counts.items())),
        "review_errors": tally.errors,
        "fallback_requests": tally.fallback_requests,
    }
