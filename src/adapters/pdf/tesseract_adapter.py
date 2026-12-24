"""OCR local d'une page par Tesseract."""

from __future__ import annotations

import shutil
import statistics
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

from src.adapters.pdf.page_renderer_adapter import PdfRenderer
from src.domains.evidence.evidence_contract import LocalOcrError, PageLayout
from src.domains.evidence.ocr.ocr_rules import tsv_to_blocks
from src.domains.evidence.ocr.skew_rules import estimate_skew_degrees


@dataclass(frozen=True)
class OcrPageResult:
    layout: PageLayout
    raw_tsv: str
    mean_confidence: float | None
    engine: str = "tesseract"


def ocr_page(
    renderer: PdfRenderer,
    page_index: int,
    *,
    dpi: int = 300,
    language: str = "eng",
) -> OcrPageResult:
    executable = shutil.which("tesseract")
    if executable is None:
        raise LocalOcrError("Tesseract is not installed or is not available on PATH.")

    with tempfile.TemporaryDirectory(prefix="pdf-evidence-ocr-") as temporary:
        image_path = Path(temporary) / f"page-{page_index + 1:06d}.png"
        renderer.render(page_index, image_path, dpi=dpi)
        command = [
            executable,
            str(image_path),
            "stdout",
            "-l",
            language,
            "--psm",
            "3",
            "tsv",
        ]
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=False,
            timeout=180,
        )
    if result.returncode != 0:
        message = result.stderr.strip() or "unknown Tesseract failure"
        raise LocalOcrError(f"Tesseract failed on PDF page {page_index + 1}: {message}")

    native_layout = renderer.layout(page_index)
    blocks, confidences = tsv_to_blocks(
        result.stdout,
        page_width=native_layout.width,
        page_height=native_layout.height,
        dpi=dpi,
    )
    if not blocks:
        raise LocalOcrError(f"Tesseract returned no words on PDF page {page_index + 1}.")
    mean_confidence = statistics.fmean(confidences) / 100 if confidences else None
    return OcrPageResult(
        layout=PageLayout(
            width=native_layout.width,
            height=native_layout.height,
            rotation=native_layout.rotation,
            blocks=blocks,
            text_source="tesseract_ocr",
            text_confidence=mean_confidence,
            alerts=(
                ("scan_skew_detected",) if abs(estimate_skew_degrees(result.stdout)) >= 0.7 else ()
            ),
            skew_degrees=estimate_skew_degrees(result.stdout),
        ),
        raw_tsv=result.stdout,
        mean_confidence=mean_confidence,
    )
