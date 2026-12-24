"""Lire une page : texte du PDF, ou OCR local quand ce texte manque."""

from __future__ import annotations

from dataclasses import dataclass

from src.domains.evidence.evidence_contract import LocalOcrError, PageLayout
from src.domains.evidence.ocr.ocr_rules import should_run_ocr
from src.domains.evidence.ports_contract import EvidenceTools, OcrRequest, OpenPdf

MAX_OCR_DPI = 350


@dataclass(frozen=True)
class PageReading:
    layout: PageLayout
    by_ocr: bool = False
    ocr_error: str | None = None


def read_page(
    tools: EvidenceTools,
    pdf: OpenPdf,
    page_index: int,
    *,
    dpi: int,
    language: str,
    min_characters: int = 120,
) -> PageReading:
    """Un OCR en échec ne perd pas la page : elle garde son texte d'origine et une erreur."""
    layout = pdf.layout(page_index)
    if not should_run_ocr(layout, min_characters):
        return PageReading(layout)
    try:
        request = OcrRequest(page_index, min(dpi, MAX_OCR_DPI), language)
        return PageReading(tools.read_by_ocr(pdf, request), by_ocr=True)
    except LocalOcrError as error:
        return PageReading(layout, ocr_error=str(error))
