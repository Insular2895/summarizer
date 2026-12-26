"""Du PDF à la synthèse."""

from src.domains.documents.complexity_rules import (
    FORMULA_RE,
    PdfComplexity,
    classify,
    count_table_hints,
    pages_to_sample,
)
from src.domains.documents.document_contract import (
    DocumentFiles,
    DocumentRequest,
    DocumentTools,
)
from src.domains.documents.document_service import DocumentService
from src.domains.documents.engine_rules import PdfEnginePlan, choose_engine_order
from src.domains.documents.markdown_rules import UNREAD_PAGE, clean_markdown

__all__ = [
    "FORMULA_RE",
    "UNREAD_PAGE",
    "DocumentFiles",
    "DocumentRequest",
    "DocumentService",
    "DocumentTools",
    "PdfComplexity",
    "PdfEnginePlan",
    "choose_engine_order",
    "classify",
    "clean_markdown",
    "count_table_hints",
    "pages_to_sample",
]
