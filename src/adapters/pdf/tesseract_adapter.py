"""OCR local d'une page par Tesseract."""

from __future__ import annotations

import shutil
import statistics
import subprocess
import tempfile
from pathlib import Path

from src.domains.evidence import (
    LocalOcrError,
    OcrRequest,
    OpenPdf,
    PageLayout,
    estimate_skew_degrees,
    tsv_to_blocks,
)

TIMEOUT_SECONDS = 180
SKEW_ALERT_DEGREES = 0.7


def read_by_ocr(renderer: OpenPdf, request: OcrRequest) -> PageLayout:
    """La page garde ses dimensions ; ses blocs viennent de l'image."""
    page = request.page_index + 1
    tsv = _run_tesseract(renderer, request)
    native = renderer.layout(request.page_index)
    blocks, confidences = tsv_to_blocks(
        tsv, page_width=native.width, page_height=native.height, dpi=request.dpi
    )
    if not blocks:
        raise LocalOcrError(f"Tesseract returned no words on PDF page {page}.")
    skew = estimate_skew_degrees(tsv)
    return PageLayout(
        width=native.width,
        height=native.height,
        rotation=native.rotation,
        blocks=blocks,
        text_source="tesseract_ocr",
        text_confidence=statistics.fmean(confidences) / 100 if confidences else None,
        alerts=("scan_skew_detected",) if abs(skew) >= SKEW_ALERT_DEGREES else (),
        skew_degrees=skew,
    )


def _run_tesseract(renderer: OpenPdf, request: OcrRequest) -> str:
    executable = shutil.which("tesseract")
    if executable is None:
        raise LocalOcrError("Tesseract is not installed or is not available on PATH.")
    page = request.page_index + 1
    with tempfile.TemporaryDirectory(prefix="pdf-evidence-ocr-") as temporary:
        image_path = Path(temporary) / f"page-{page:06d}.png"
        renderer.render(request.page_index, image_path, dpi=request.dpi)
        result = subprocess.run(
            [executable, str(image_path), "stdout", "-l", request.language, "--psm", "3", "tsv"],
            capture_output=True,
            text=True,
            check=False,
            timeout=TIMEOUT_SECONDS,
        )
    if result.returncode != 0:
        message = result.stderr.strip() or "unknown Tesseract failure"
        raise LocalOcrError(f"Tesseract failed on PDF page {page}: {message}")
    return result.stdout
