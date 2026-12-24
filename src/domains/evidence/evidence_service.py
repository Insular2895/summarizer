"""Toutes les pages : lire, détecter, contrôler, vérifier, rendre compte."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path

from src.domains.costs import CallMeter
from src.domains.evidence.detection.detection_rules import detect_elements
from src.domains.evidence.detection.linking_rules import link_cross_page_context
from src.domains.evidence.evaluation.golden_rules import evaluate_sidecar
from src.domains.evidence.evidence_contract import DetectedElement, TechnicalReviewResult
from src.domains.evidence.packets.packet_service import build_evidence_packet
from src.domains.evidence.page_reading_service import read_page
from src.domains.evidence.ports_contract import EvidenceTools, OpenPdf, Reviewer
from src.domains.evidence.quality_report_rules import PassReport, quality_report
from src.domains.evidence.review.review_session_service import ReviewSession
from src.domains.evidence.validation.deterministic_rules import run_deterministic_checks

ALERTS_NEEDING_NEIGHBOURS = {"table_continued_requires_context", "figure_caption_on_previous_page"}


@dataclass(frozen=True)
class EvidenceOptions:
    dpi: int = 350
    visual_review_enabled: bool = True
    max_visual_calls: int = 40
    include_context: bool = False
    ocr_language: str = "eng"
    ocr_min_native_characters: int = 120


class EvidenceService:
    def __init__(
        self,
        tools: EvidenceTools,
        options: EvidenceOptions,
        reviewer: Reviewer | None = None,
        meter: CallMeter | None = None,
    ) -> None:
        self.tools, self.options = tools, options
        self.reviewer, self.meter = reviewer, meter

    def run(
        self, pdf_path: Path, output_base: Path, *, max_pages: int | None = None
    ) -> TechnicalReviewResult:
        store, options = self.tools.store, self.options
        pdf_path = pdf_path.expanduser().resolve()
        manifest = store.fingerprint(pdf_path)
        evidence_root = output_base.with_suffix(".evidence")
        store.write_json(evidence_root / "manifest.json", asdict(manifest))
        pages = manifest.page_count if max_pages is None else min(max_pages, manifest.page_count)
        report = PassReport(manifest, pages)
        session = ReviewSession(
            store,
            pdf_path,
            self.reviewer,
            enabled=options.visual_review_enabled,
            max_requests=options.max_visual_calls,
            meter=self.meter,
        )
        with self.tools.open_pdf(pdf_path) as pdf:
            if pdf.page_count != manifest.page_count:
                raise RuntimeError("Renderer and parser disagree on the PDF page count.")
            self._read_pages(pdf, report, session, evidence_root)
        store.assert_unchanged(manifest, pdf_path)
        return self._write_reports(report, session, output_base, evidence_root)

    def _read_pages(
        self, pdf: OpenPdf, report: PassReport, session: ReviewSession, evidence_root: Path
    ) -> None:
        previous: list[DetectedElement] = []
        for page_index in range(report.pages):
            elements = self._detect(pdf, report, page_index, previous)
            for element in elements:
                run_deterministic_checks(element)
                packet = build_evidence_packet(
                    self.tools,
                    pdf,
                    report.manifest,
                    element,
                    evidence_root,
                    dpi=self.options.dpi,
                    include_context=self._needs_neighbours(element),
                )
                session.review(element, packet)
            report.elements += elements
            previous = elements

    def _detect(
        self,
        pdf: OpenPdf,
        report: PassReport,
        page_index: int,
        previous: list[DetectedElement],
    ) -> list[DetectedElement]:
        options = self.options
        reading = read_page(
            self.tools,
            pdf,
            page_index,
            dpi=options.dpi,
            language=options.ocr_language,
            min_characters=options.ocr_min_native_characters,
        )
        report.ocr_pages += int(reading.by_ocr)
        elements = detect_elements(report.manifest.document_id, page_index, reading.layout)
        link_cross_page_context(previous, elements)
        if reading.ocr_error:
            error = {"pdf_page_number": page_index + 1, "error": reading.ocr_error}
            report.ocr_errors.append(error)
            for element in elements:
                element.alerts.append("local_ocr_failed")
        return elements

    def _needs_neighbours(self, element: DetectedElement) -> bool:
        return self.options.include_context or not ALERTS_NEEDING_NEIGHBOURS.isdisjoint(
            element.alerts
        )

    def _write_reports(
        self, report: PassReport, session: ReviewSession, output_base: Path, evidence_root: Path
    ) -> TechnicalReviewResult:
        store, options, tally = self.tools.store, self.options, session.tally
        sidecar = {
            "schema_version": "2.0",
            "manifest": asdict(report.manifest),
            "pages_analyzed": report.pages,
            "elements": [element.to_dict() for element in report.elements],
        }
        quality = quality_report(
            report,
            tally,
            enabled=options.visual_review_enabled,
            available=self.reviewer is not None,
            max_requests=options.max_visual_calls,
        )
        quality |= evaluate_sidecar(sidecar, store.annotations())
        return TechnicalReviewResult(
            manifest_path=evidence_root / "manifest.json",
            sidecar_path=store.write_json(output_base.with_suffix(".sidecar.json"), sidecar),
            quality_report_path=store.write_json(output_base.with_suffix(".quality.json"), quality),
            evidence_root=evidence_root,
            pages_analyzed=report.pages,
            elements_detected=len(report.elements),
            gemini_calls=tally.requests,
            gemini_successes=tally.successes,
            gemini_failures=tally.failures,
            gemini_circuit_open=tally.stopped_because is not None,
            status_counts=report.status_counts,
        )
