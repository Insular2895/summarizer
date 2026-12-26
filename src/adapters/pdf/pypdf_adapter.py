"""Lecture directe du texte par pypdf."""

from __future__ import annotations

from pathlib import Path

from pypdf import PageObject, PdfReader
from pypdf.errors import FileNotDecryptedError, PyPdfError

from src.domains.documents import (
    FORMULA_RE,
    PdfComplexity,
    classify,
    count_table_hints,
    pages_to_sample,
)
from src.shared.slug_rules import safe_slug
from src.storage.files_repository import ensure_dir

UNREAD_PAGE = "[Aucun texte lisible sur cette page du PDF : à vérifier dans l'original.]"


class UnreadablePdfError(RuntimeError):
    """Le fichier lui-même est en cause : changer de moteur n'y ferait rien."""


def open_pdf(pdf_path: Path) -> PdfReader:
    try:
        reader = PdfReader(str(pdf_path))
        len(reader.pages)
    except FileNotDecryptedError as error:
        raise UnreadablePdfError(
            f"{pdf_path.name} est protégé par un mot de passe. Enregistre une copie sans "
            "protection, puis recommence."
        ) from error
    except PyPdfError as error:
        raise UnreadablePdfError(
            f"{pdf_path.name} est vide, incomplet ou n'est pas un PDF ({error})."
        ) from error
    if not reader.pages:
        raise UnreadablePdfError(f"{pdf_path.name} ne contient aucune page.")
    return reader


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
    reader = open_pdf(pdf_path)
    pages = reader.pages[:max_pages] if max_pages is not None else reader.pages
    texts = [_page_text(page) for page in pages]
    if not any(texts):
        raise RuntimeError("pypdf did not extract any text from this PDF.")

    ensure_dir(output_path.parent)
    # Une page muette est annoncée : la passer sous silence ferait croire à un document complet.
    parts = [
        f"# Page {number}\n\n{text or UNREAD_PAGE}" for number, text in enumerate(texts, start=1)
    ]
    output_path.write_text("\n\n".join(parts) + "\n", encoding="utf-8")
    return output_path


def _page_text(page: PageObject) -> str:
    """Une page abîmée n'emporte pas les autres."""
    try:
        return (page.extract_text() or "").strip()
    except Exception:
        return ""


def analyze_pdf_complexity(pdf_path: Path, max_sample_pages: int = 8) -> PdfComplexity:
    reader = open_pdf(pdf_path)
    page_count = len(reader.pages)
    sample_indexes = pages_to_sample(page_count, max_sample_pages)
    texts: list[str] = []
    image_count = 0

    for index in sample_indexes:
        page = reader.pages[index]
        texts.append(_page_text(page))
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
