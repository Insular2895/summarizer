"""Les vérifications visuelles d'un document : combien, jusqu'à quand, et que faire ensuite.

Un quota épuisé ou un coût refusé arrête les demandes pour tout le document.
Les preuves locales sont gardées dans tous les cas.
"""

from __future__ import annotations

from pathlib import Path

from src.domains.costs import CallMeter, CostRefusedError
from src.domains.evidence.evidence_contract import DetectedElement, ReviewStatus
from src.domains.evidence.ports_contract import EvidenceStore, Reviewer
from src.domains.evidence.review.fallback_service import write_fallback_request
from src.domains.evidence.review.tally_contract import ReviewTally
from src.domains.evidence.validation.status_rules import status_after_visual_review
from src.domains.models import LLMQuotaError, is_quota_exhaustion

NEEDS_A_PERSON = {
    ReviewStatus.NEEDS_VISUAL_REVIEW,
    ReviewStatus.HUMAN_REVIEW_REQUIRED,
    ReviewStatus.BLOCKED,
}


class ReviewSession:
    def __init__(
        self,
        store: EvidenceStore,
        pdf_path: Path,
        reviewer: Reviewer | None,
        *,
        enabled: bool,
        max_requests: int,
        meter: CallMeter | None = None,
    ) -> None:
        self.store, self.pdf_path = store, pdf_path
        self.reviewer, self.meter = reviewer, meter
        self.enabled, self.max_requests = enabled, max_requests
        self.tally = ReviewTally()

    def review(self, element: DetectedElement, packet: Path) -> None:
        """Met à jour le statut de l'élément."""
        reviewer = self.reviewer
        if reviewer is not None and self._may_ask():
            self._ask(reviewer, element, packet)
        elif self.enabled and element.status != ReviewStatus.IMAGE_ONLY:
            self._defer(element, packet)

    def _may_ask(self) -> bool:
        return self.tally.stopped_because is None and self.tally.requests < self.max_requests

    def _ask(self, reviewer: Reviewer, element: DetectedElement, packet: Path) -> None:
        self.tally.attempts += 1
        try:
            element.visual_review = reviewer.review(element, packet)
            element.status = status_after_visual_review(element, element.visual_review)
        except Exception as error:  # keep local evidence even if remote review fails
            self._record_failure(element, packet, error)
        else:
            self.tally.successes += 1
            if element.status in NEEDS_A_PERSON:
                self._hand_over(element, packet, f"visual_review_status:{element.status.value}")
        finally:
            self.tally.requests = self.meter.requests if self.meter else self.tally.attempts

    def _record_failure(self, element: DetectedElement, packet: Path, error: Exception) -> None:
        self.tally.failures += 1
        self.tally.stopped_because = _stop_reason(error)
        element.status = ReviewStatus.HUMAN_REVIEW_REQUIRED
        element.alerts.append("gemini_visual_review_failed")
        self.tally.errors.append(
            {
                "element_id": element.element_id,
                "error": str(error),
                "fallback_request": str(packet / "fallback_request.json"),
            }
        )
        self._hand_over(element, packet, str(error))

    def _defer(self, element: DetectedElement, packet: Path) -> None:
        element.status = ReviewStatus.HUMAN_REVIEW_REQUIRED
        why = self.tally.stopped_because or "budget_exhausted"
        reason = f"gemini_visual_review_{why if self.reviewer else 'unavailable'}"
        if reason not in element.alerts:
            element.alerts.append(reason)
        self._hand_over(element, packet, reason)

    def _hand_over(self, element: DetectedElement, packet: Path, reason: str) -> None:
        write_fallback_request(self.store, packet, self.pdf_path, element, reason=reason)
        self.tally.fallback_requests += 1


def _stop_reason(error: Exception) -> str | None:
    if isinstance(error, CostRefusedError):
        return "cost_refused"
    if isinstance(error, LLMQuotaError) or is_quota_exhaustion(error):
        return "quota_exhausted"
    return None
