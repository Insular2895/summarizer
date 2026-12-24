"""Preuves techniques : chaque chiffre garde sa page, son image et son statut."""

from src.domains.evidence.evaluation.golden_rules import GoldenAnnotation, evaluate_sidecar
from src.domains.evidence.evaluation.regression_rules import evaluate_regression_manifest
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    DocumentManifest,
    ElementType,
    LocalOcrError,
    PageLayout,
    ReviewStatus,
    TechnicalReviewResult,
)
from src.domains.evidence.evidence_service import EvidenceOptions, EvidenceService
from src.domains.evidence.ocr.ocr_rules import tsv_to_blocks
from src.domains.evidence.ocr.skew_rules import estimate_skew_degrees
from src.domains.evidence.packets.inspection_service import inspect_pdf_element
from src.domains.evidence.packets.packet_service import build_evidence_packet
from src.domains.evidence.ports_contract import (
    EvidenceStore,
    EvidenceTools,
    OcrRequest,
    OpenPdf,
    Reviewer,
)
from src.domains.evidence.resolution.resolution_service import (
    apply_human_review,
    create_human_review_template,
)
from src.domains.evidence.review.fallback_service import record_codex_visual_fallback
from src.domains.evidence.review.visual_review_service import VisualReviewer

__all__ = [
    "BoundingBox",
    "DetectedElement",
    "DocumentManifest",
    "ElementType",
    "EvidenceOptions",
    "EvidenceService",
    "EvidenceStore",
    "EvidenceTools",
    "GoldenAnnotation",
    "LocalOcrError",
    "OcrRequest",
    "OpenPdf",
    "PageLayout",
    "ReviewStatus",
    "Reviewer",
    "TechnicalReviewResult",
    "VisualReviewer",
    "apply_human_review",
    "build_evidence_packet",
    "create_human_review_template",
    "estimate_skew_degrees",
    "evaluate_regression_manifest",
    "evaluate_sidecar",
    "inspect_pdf_element",
    "record_codex_visual_fallback",
    "tsv_to_blocks",
]
