"""Préparer les preuves d'une page demandée par une personne."""

from __future__ import annotations

from dataclasses import asdict
from pathlib import Path

from src.domains.evidence.detection.detection_rules import detect_elements
from src.domains.evidence.detection.page_number_rules import page_identity
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    DocumentManifest,
    ElementType,
    ReviewStatus,
)
from src.domains.evidence.packets.packet_service import build_evidence_packet
from src.domains.evidence.page_reading_service import read_page
from src.domains.evidence.ports_contract import EvidenceTools, OpenPdf


def inspect_pdf_element(
    tools: EvidenceTools,
    pdf_path: Path,
    pdf_page_number: int,
    output_root: Path,
    *,
    element_id: str | None = None,
    bbox: BoundingBox | None = None,
    dpi: int = 450,
    include_context: bool = True,
    ocr_language: str = "eng",
) -> Path:
    manifest = tools.store.fingerprint(pdf_path)
    if not 1 <= pdf_page_number <= manifest.page_count:
        raise ValueError(
            f"PDF page number must be between 1 and {manifest.page_count}; got {pdf_page_number}"
        )
    page_index = pdf_page_number - 1
    with tools.open_pdf(pdf_path) as pdf:
        layout = read_page(tools, pdf, page_index, dpi=dpi, language=ocr_language).layout
        elements = detect_elements(manifest.document_id, page_index, layout)
        if not elements and bbox is not None:
            element = _manual_crop(pdf, manifest, page_index, bbox, layout.text_source)
        else:
            element = _choose_element(elements, element_id)
        element.bbox = bbox or element.bbox
        packet = build_evidence_packet(
            tools, pdf, manifest, element, output_root, dpi=dpi, include_context=include_context
        )
    inspection = {"manifest": asdict(manifest), "element": element.to_dict()}
    tools.store.write_json(packet / "inspection.json", inspection)
    tools.store.assert_unchanged(manifest, pdf_path)
    return packet


def _manual_crop(
    pdf: OpenPdf, manifest: DocumentManifest, page_index: int, bbox: BoundingBox, text_source: str
) -> DetectedElement:
    return DetectedElement(
        element_id=f"p{page_index + 1:06d}-manual-crop",
        element_type=ElementType.FIGURE,
        page=page_identity(manifest.document_id, page_index, pdf.native_text(page_index)),
        bbox=bbox,
        raw_text="",
        extraction_candidate={"raw_ocr": ""},
        status=ReviewStatus.NEEDS_VISUAL_REVIEW,
        alerts=["manual_bbox_inspection"],
        text_source=text_source,
    )


def _choose_element(elements: list[DetectedElement], element_id: str | None) -> DetectedElement:
    if not elements:
        raise RuntimeError("No complex element was detected on this page; provide a bbox.")
    if element_id is None:
        return elements[0]
    for element in elements:
        if element.element_id == element_id:
            return element
    available = ", ".join(element.element_id for element in elements)
    raise ValueError(f"Unknown element_id {element_id!r}. Available: {available}")
