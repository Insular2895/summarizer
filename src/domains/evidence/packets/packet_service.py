"""Le dossier de preuves d'un élément : page, recadrage, textes, métadonnées."""

from __future__ import annotations

from dataclasses import asdict
from pathlib import Path
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement, DocumentManifest
from src.domains.evidence.ports_contract import EvidenceTools, OpenPdf

CONTEXT_DPI = 250
RED_INK_RATIO = 0.0005


def build_evidence_packet(
    tools: EvidenceTools,
    pdf: OpenPdf,
    manifest: DocumentManifest,
    element: DetectedElement,
    evidence_root: Path,
    *,
    dpi: int = 350,
    include_context: bool = False,
) -> Path:
    packet = evidence_root / element.element_id
    page_index = element.page.pdf_page_index
    _render_images(tools, pdf, element, packet, dpi)
    if include_context:
        _render_neighbours(pdf, page_index, packet, min(dpi, CONTEXT_DPI))
    tools.store.write_text(packet / "native_text.txt", pdf.native_text(page_index))
    tools.store.write_text(packet / "ocr_text.txt", element.raw_text)
    tools.store.write_json(packet / "extraction_candidate.json", element.extraction_candidate)
    tools.store.write_json(packet / "metadata.json", _metadata(manifest, element))
    return packet


def _render_images(
    tools: EvidenceTools, pdf: OpenPdf, element: DetectedElement, packet: Path, dpi: int
) -> None:
    page_index = element.page.pdf_page_index
    page = pdf.render(page_index, packet / "full_page_original.png", dpi=dpi)
    annotated = tools.red_ratio(page) >= RED_INK_RATIO
    if annotated and "external_annotations_detected" not in element.alerts:
        element.alerts.append("external_annotations_detected")
    tools.store.copy(page, packet / "full_page_preprocessed.png")
    crop = pdf.render(page_index, packet / "element_crop_original.png", dpi=dpi, bbox=element.bbox)
    tools.store.copy(crop, packet / "element_crop_normalized.png")


def _render_neighbours(pdf: OpenPdf, page_index: int, packet: Path, dpi: int) -> None:
    if page_index > 0:
        pdf.render(page_index - 1, packet / "previous_page.png", dpi=dpi)
    if page_index + 1 < pdf.page_count:
        pdf.render(page_index + 1, packet / "next_page.png", dpi=dpi)


def _metadata(manifest: DocumentManifest, element: DetectedElement) -> dict[str, Any]:
    page = element.page
    return {
        "document_id": manifest.document_id,
        "source_sha256": manifest.sha256,
        "pdf_page_index": page.pdf_page_index,
        "pdf_page_number": page.pdf_page_index + 1,
        "printed_page": page.printed_page_normalized,
        "chapter": page.chapter,
        "section": page.section,
        "element_id": element.element_id,
        "element_type": element.element_type.value,
        "bbox": element.bbox.as_list(),
        "source_rotation": element.rotation,
        "rotation_applied": element.rotation,
        "normalization_method": "pymupdf_page_rotation_then_crop",
        "ocr_text_source": element.text_source,
        "data_digitized": element.data_digitized,
        "alerts": element.alerts,
        "page_identity": asdict(page),
    }
