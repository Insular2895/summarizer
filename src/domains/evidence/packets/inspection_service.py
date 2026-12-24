"""Préparer les preuves d'une page demandée par une personne."""

from __future__ import annotations

from contextlib import suppress
from dataclasses import asdict
from pathlib import Path

from src.adapters.desktop_adapter import open_with_desktop
from src.adapters.pdf.page_renderer_adapter import PdfRenderer
from src.adapters.pdf.tesseract_adapter import ocr_page
from src.domains.evidence.detection.detection_rules import detect_elements
from src.domains.evidence.detection.page_number_rules import page_identity
from src.domains.evidence.evidence_contract import (
    BoundingBox,
    DetectedElement,
    DocumentManifest,
    ElementType,
    LocalOcrError,
    ReviewStatus,
)
from src.domains.evidence.ocr.ocr_rules import should_run_ocr
from src.domains.evidence.packets.packet_service import build_evidence_packet
from src.storage.json_repository import write_json


def inspect_pdf_element(
    pdf_path: Path,
    pdf_page_number: int,
    output_root: Path,
    *,
    element_id: str | None = None,
    bbox: BoundingBox | None = None,
    dpi: int = 450,
    include_context: bool = True,
    open_images: bool = False,
    ocr_language: str = "eng",
) -> Path:
    manifest = DocumentManifest.from_pdf(pdf_path)
    page_index = pdf_page_number - 1
    if page_index < 0 or page_index >= manifest.page_count:
        raise ValueError(
            f"PDF page number must be between 1 and {manifest.page_count}; got {pdf_page_number}"
        )
    with PdfRenderer(pdf_path) as renderer:
        layout = renderer.layout(page_index)
        if should_run_ocr(layout):
            with suppress(LocalOcrError):
                layout = ocr_page(
                    renderer,
                    page_index,
                    dpi=min(dpi, 350),
                    language=ocr_language,
                ).layout
        elements = detect_elements(manifest.document_id, page_index, layout)
        if not elements and bbox is not None:
            identity = page_identity(
                manifest.document_id,
                page_index,
                renderer.native_text(page_index),
            )
            element = DetectedElement(
                element_id=f"p{pdf_page_number:06d}-manual-crop",
                element_type=ElementType.FIGURE,
                page=identity,
                bbox=bbox,
                raw_text="",
                extraction_candidate={"raw_ocr": ""},
                status=ReviewStatus.NEEDS_VISUAL_REVIEW,
                alerts=["manual_bbox_inspection"],
                text_source=layout.text_source,
            )
        else:
            element = _choose_element(elements, element_id)
        if bbox is not None:
            element.bbox = bbox
        packet = build_evidence_packet(
            renderer,
            manifest,
            element,
            output_root,
            dpi=dpi,
            include_context=include_context,
        )
    write_json(
        packet / "inspection.json", {"manifest": asdict(manifest), "element": element.to_dict()}
    )
    manifest.assert_source_unchanged(pdf_path)
    if open_images:
        open_with_desktop(packet / "full_page_original.png")
        open_with_desktop(packet / "element_crop_normalized.png")
    return packet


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
