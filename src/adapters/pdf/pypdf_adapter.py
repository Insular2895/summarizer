"""Lecture directe du texte par pypdf."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfReader

from src.domains.documents.complexity_rules import (
    FORMULA_RE,
    PdfComplexity,
    classify,
    count_table_hints,
    pages_to_sample,
)
from src.shared.slug_rules import safe_slug
from src.storage.files_repository import ensure_dir


def extract_pdf_with_pypdf(pdf_path: Path, cache_dir: Path, max_pages: int | None = None) -> Path:
    output_dir = ensure_dir(cache_dir / safe_slug(pdf_path.stem, "pdf"))
    output_path = output_dir / f"{safe_slug(pdf_path.stem, 'pdf')}.md"
    write_pdf_text_as_markdown(pdf_path, output_path, max_pages=max_pages)
    return output_path


def write_pdf_text_as_markdown(
    pdf_path: Path,
    output_path: Path,
    max_pages: int | None = None,
) -> Path:
    try:
        from pypdf import PdfReader
    except ImportError as exc:  # pragma: no cover - environment dependent
        raise RuntimeError("pypdf is not installed. Run: pip install pypdf") from exc

    reader = PdfReader(str(pdf_path))
    pages = reader.pages[:max_pages] if max_pages is not None else reader.pages
    parts: list[str] = []
    for index, page in enumerate(pages, start=1):
        text = page.extract_text() or ""
        if text.strip():
            parts.append(f"# Page {index}\n\n{text.strip()}")
    if not parts:
        raise RuntimeError("pypdf did not extract any text from this PDF.")

    ensure_dir(output_path.parent)
    output_path.write_text("\n\n".join(parts).strip() + "\n", encoding="utf-8")
    return output_path


def analyze_pdf_complexity(pdf_path: Path, max_sample_pages: int = 8) -> PdfComplexity:
    reader = PdfReader(str(pdf_path))
    page_count = len(reader.pages)
    sample_indexes = pages_to_sample(page_count, max_sample_pages)
    texts: list[str] = []
    image_count = 0

    for index in sample_indexes:
        page = reader.pages[index]
        texts.append(page.extract_text() or "")
        image_count += _count_page_images(page)

    joined_text = "\n".join(texts)
    extracted_chars = len(joined_text.strip())
    sampled_pages = len(sample_indexes)
    avg_chars = extracted_chars // sampled_pages if sampled_pages else 0
    table_hints = count_table_hints(joined_text)
    formula_hints = len(FORMULA_RE.findall(joined_text))
    scanned_likely = (
        page_count > 0 and avg_chars < 120 and image_count >= max(1, sampled_pages // 2)
    )
    complexity, reasons = classify(
        page_count=page_count,
        avg_chars=avg_chars,
        image_count=image_count,
        table_hints=table_hints,
        formula_hints=formula_hints,
        scanned_likely=scanned_likely,
    )
    return PdfComplexity(
        page_count=page_count,
        sampled_pages=sampled_pages,
        extracted_chars=extracted_chars,
        avg_chars_per_page=avg_chars,
        image_count=image_count,
        table_hint_count=table_hints,
        formula_hint_count=formula_hints,
        scanned_likely=scanned_likely,
        complexity=complexity,
        reasons=reasons,
    )


def _count_page_images(page: object) -> int:
    try:
        resources = page.get("/Resources", {})  # type: ignore[attr-defined]
        xobjects = resources.get("/XObject", {})
        return sum(1 for item in xobjects.values() if item.get("/Subtype") == "/Image")
    except Exception:
        return 0
