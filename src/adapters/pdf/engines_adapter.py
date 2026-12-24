"""Les moteurs installés sur cette machine."""

from __future__ import annotations

import shutil
from importlib.util import find_spec
from pathlib import Path

from src.adapters.pdf.pypdf_adapter import analyze_pdf_complexity
from src.domains.documents.engine_rules import PdfEnginePlan, choose_engine_order


def build_pdf_engine_plan(pdf_path: Path) -> PdfEnginePlan:
    complexity = analyze_pdf_complexity(pdf_path)
    available = {
        "ocrmypdf": is_ocrmypdf_ready(),
        "mineru": shutil.which("mineru") is not None,
        "marker": shutil.which("marker_single") is not None,
        "text": True,
    }
    fallback_order = choose_engine_order(complexity, available)
    return PdfEnginePlan(
        preferred_engine=fallback_order[0],
        fallback_order=fallback_order,
        complexity=complexity,
        available_engines=available,
    )


def is_ocrmypdf_installed() -> bool:
    return find_spec("ocrmypdf") is not None or shutil.which("ocrmypdf") is not None


def is_ocrmypdf_ready() -> bool:
    if not is_ocrmypdf_installed():
        return False
    return (
        _has_ghostscript()
        and shutil.which("tesseract") is not None
        and shutil.which("qpdf") is not None
    )


def _has_ghostscript() -> bool:
    return shutil.which("gs") is not None or shutil.which("gswin64c") is not None
