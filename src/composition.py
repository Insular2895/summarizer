"""Le seul endroit qui relie les domaines à la machine, au disque et aux fournisseurs."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

from src.adapters.pdf.engines_adapter import build_pdf_engine_plan
from src.adapters.pdf.marker_adapter import extract_pdf_with_marker
from src.adapters.pdf.mineru_adapter import extract_pdf_with_mineru
from src.adapters.pdf.ocrmypdf_adapter import extract_pdf_with_ocrmypdf
from src.adapters.pdf.page_renderer_adapter import PdfRenderer, red_annotation_ratio
from src.adapters.pdf.pypdf_adapter import extract_pdf_with_pypdf
from src.adapters.pdf.tesseract_adapter import read_by_ocr
from src.adapters.youtube_adapter import YouTubeExtractor
from src.config.paths import project_path
from src.config.settings import load_models, load_settings
from src.domains.costs import CallMeter
from src.domains.documents import DocumentRequest, DocumentService, DocumentTools
from src.domains.evidence import (
    EvidenceOptions,
    EvidenceService,
    EvidenceTools,
    Reviewer,
    TechnicalReviewResult,
    VisualReviewer,
)
from src.domains.models import LLMError, ModelRouter
from src.domains.summaries import PdfSummarizer, SummaryTools, VideoSummarizer
from src.domains.videos import VideoService, VideoTools
from src.providers.factory import create_llm_client
from src.providers.metering import create_meter
from src.storage.evidence_repository import EvidenceRepository
from src.storage.job_repository import JobRepository
from src.storage.output_repository import DocumentRepository, VideoRepository, write_text

Progress = Callable[[str], None]
GOLDEN_ANNOTATIONS = ("tests", "golden", "pdf_evidence", "annotations")


def evidence_tools(annotations: Path | None = None) -> EvidenceTools:
    return EvidenceTools(
        open_pdf=PdfRenderer,
        read_by_ocr=read_by_ocr,
        red_ratio=red_annotation_ratio,
        store=EvidenceRepository(annotations or project_path(*GOLDEN_ANNOTATIONS)),
    )


def new_meter() -> CallMeter:
    """Un compteur par document : `spent_usd` est ce que ce document a coûté."""
    return create_meter()


def evidence_service(
    options: EvidenceOptions | None = None,
    reviewer: Reviewer | None = None,
    meter: CallMeter | None = None,
) -> EvidenceService:
    """Sans clé configurée, les preuves locales sont produites sans vérification visuelle."""
    options, tools = options or EvidenceOptions(), evidence_tools()
    if reviewer is not None or not options.visual_review_enabled:
        return EvidenceService(tools, options, reviewer)
    meter = (meter or new_meter()).limited(options.max_visual_calls)
    try:
        client = create_llm_client(meter)
    except LLMError:
        return EvidenceService(tools, options)
    model = load_models().get("pdf_visual_verifier")
    if model is None:
        raise RuntimeError("Missing pdf_visual_verifier model configuration.")
    prompt = _prompt("pdf_visual_verifier.md")
    return EvidenceService(
        tools, options, VisualReviewer(client, model, prompt, tools.store), meter
    )


def document_service(
    progress: Progress, root: Path | None = None, meter: CallMeter | None = None
) -> DocumentService:
    """`root` isole les fichiers d'une demande ; par défaut, le dossier du projet."""
    store = DocumentRepository(root)
    cache, spending = store.extraction_cache, meter or new_meter()

    def collect_evidence(request: DocumentRequest, base: Path) -> TechnicalReviewResult | None:
        settings = load_settings().get("pdf", {}).get("evidence", {})
        if not settings.get("enabled", True):
            return None
        progress("[4/8] Evidence packets et sidecar canonique")
        service = evidence_service(_evidence_options(settings, request), meter=spending)
        return service.run(request.file_path, base, max_pages=request.max_pages)

    summarizer = PdfSummarizer(_summary_tools("pdf_knowledge.md", spending))
    return DocumentService(
        DocumentTools(
            store=store,
            engines={
                "mineru": lambda r: extract_pdf_with_mineru(r.file_path, cache, r.max_pages),
                "marker": lambda r: extract_pdf_with_marker(r.file_path, cache),
                "ocrmypdf": lambda r: extract_pdf_with_ocrmypdf(
                    r.file_path, cache, r.max_pages, r.ocr_language
                ),
                "text": lambda r: extract_pdf_with_pypdf(r.file_path, cache, r.max_pages),
            },
            plan=build_pdf_engine_plan,
            collect_evidence=collect_evidence,
            summarizer=summarizer,
            progress=progress,
        )
    )


def video_service(progress: Progress, ask: Callable[[str], str]) -> VideoService:
    summarizer = VideoSummarizer(_summary_tools("video_summary.md"))
    return VideoService(
        VideoTools(
            source=YouTubeExtractor(project_path("cache", "transcripts")),
            store=VideoRepository(),
            jobs=JobRepository(),
            summarizer=summarizer,
            progress=progress,
            ask=ask,
        )
    )


def _evidence_options(settings: dict[str, Any], request: DocumentRequest) -> EvidenceOptions:
    visual = request.visual_review and bool(settings.get("visual_review_enabled", True))
    return EvidenceOptions(
        dpi=int(settings.get("dpi", 350)),
        visual_review_enabled=visual,
        max_visual_calls=int(settings.get("max_visual_calls_per_document", 40)),
        include_context=bool(settings.get("include_context", False)),
        ocr_language=request.ocr_language,
        ocr_min_native_characters=int(settings.get("ocr_min_native_characters", 120)),
    )


def _summary_tools(prompt: str, meter: CallMeter | None = None) -> SummaryTools:
    router = ModelRouter(load_models())
    return SummaryTools(lambda: create_llm_client(meter), router, _prompt(prompt), write_text)


def _prompt(name: str) -> str:
    return project_path("prompts", name).read_text(encoding="utf-8")
