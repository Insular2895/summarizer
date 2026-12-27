"""Vrais PDF, vraie reconnaissance de texte, vraie vidéo, vrais appels réseau locaux.

Tout est écrit pour ces essais, donc libre de droits. Seule l'IA répond un texte préparé.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import threading
from collections.abc import Iterator
from functools import partial
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pymupdf
import pytest
from pypdf import PageObject, PdfWriter

from src import composition
from src.adapters.pdf.pypdf_adapter import write_pdf_text_as_markdown
from src.domains.documents import DocumentRequest
from src.domains.evidence import OcrRequest

FACTS = ("12 heures et 25 minutes", "14,2 mètres", "47 mètres", "312 000 francs")
TIDE = "La marée haute revient toutes les 12 heures et 25 minutes, avec un marnage de 14,2 mètres."
LIGHT = "Le phare fictif de Pointe-Claire mesure 47 mètres et a coûté 312 000 francs en 1884."
ANSWER = "# Résumé préparé\n\n- Le phare mesure 47 mètres."


def _written(path: Path, texts: tuple[str, ...] = (TIDE, LIGHT)) -> Path:
    book = pymupdf.open()
    for text in texts:
        page = book.new_page()
        page.insert_textbox((60, 60, 535, 780), f"{text}\n\n" * 2, fontsize=13)
    book.save(path)
    return path


def _scanned(path: Path, texts: tuple[str, ...] = (TIDE, LIGHT)) -> Path:
    book, scan = pymupdf.open(_written(path.with_name("source.pdf"), texts)), pymupdf.open()
    for page in book:
        image = page.get_pixmap(dpi=200).tobytes("png")
        target = scan.new_page()
        target.insert_image(target.rect, stream=image)
    scan.save(path)
    return path


class _Assistant(BaseHTTPRequestHandler):
    def log_message(self, *_: Any) -> None: ...

    def do_POST(self) -> None:
        seen = self.server.seen  # type: ignore[attr-defined]
        seen.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        if self.server.down:  # type: ignore[attr-defined]
            self.send_error(500)
            return
        message = {"message": {"content": ANSWER}, "finish_reason": "stop"}
        usage = {"prompt_tokens": 100, "completion_tokens": 20}
        body = json.dumps({"choices": [message], "usage": usage}).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def _serve(handler: Any) -> ThreadingHTTPServer:
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


@pytest.fixture
def assistant(monkeypatch: pytest.MonkeyPatch) -> Iterator[Any]:
    server: Any = _serve(_Assistant)
    server.seen, server.down = [], False
    monkeypatch.setenv("LLM_PROVIDER", "openai_compatible")
    monkeypatch.setenv("LLM_API_KEY", "essai-local")
    monkeypatch.setenv("LLM_BASE_URL", f"http://127.0.0.1:{server.server_port}/v1")
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    yield server
    server.shutdown()


def _summarize(pdf: Path, root: Path, **options: Any) -> Path:
    service = composition.document_service(lambda _: None, root)
    return service.summarize(DocumentRequest(pdf, visual_review=False, **options))


def test_written_pdf_keeps_every_figure_and_reaches_the_assistant(
    tmp_path: Path, assistant: Any
) -> None:
    summary = _summarize(_written(tmp_path / "livre.pdf"), tmp_path)
    transcription = summary.with_name("livre.transcription.md").read_text(encoding="utf-8")
    transcription = " ".join(transcription.split())
    assert all(fact in transcription for fact in FACTS)
    assert "Le phare mesure 47 mètres." in summary.read_text(encoding="utf-8")
    assert "1884" in json.dumps(assistant.seen)


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract absent")
def test_scanned_page_is_really_read(tmp_path: Path) -> None:
    with composition.PdfRenderer(_scanned(tmp_path / "scan.pdf")) as renderer:
        page = composition.read_by_ocr(renderer, OcrRequest(page_index=1, dpi=200, language="eng"))
    text = " ".join(block["text"] for block in page.blocks)
    assert "47" in text and "1884" in text and page.text_source == "tesseract_ocr"


STATEMENTS = tuple(
    f"Relevé fictif {name}, trimestre {number}\nLoyer\n1 200\n1 200\nPart payée\n3 / 4"
    for number, name in enumerate(("Anse", "Baie", "Cap", "Dune"), 1)
)


def _by_page(summary: Path, name: str) -> list[str]:
    text = summary.with_name(f"{name}.transcription.md").read_text(encoding="utf-8")
    return text.split("# Page ")[1:]


def _holds_every_figure(pages: list[str]) -> bool:
    compact = [page.replace(" ", "") for page in pages]
    return len(pages) == 4 and all(
        page.startswith(str(number)) and page.count("1200") >= 4 and page.count("3/4") >= 2
        for number, page in enumerate(compact, 1)
    )


def test_the_same_amounts_stay_on_each_of_four_statements(tmp_path: Path, assistant: Any) -> None:
    """« 1 200 » deux fois de suite, sur quatre pages : rien ne disparaît."""
    pdf = _written(tmp_path / "releves.pdf", STATEMENTS)
    summary = _summarize(pdf, tmp_path, engine="text")
    assert _holds_every_figure(_by_page(summary, "releves"))
    sent = json.dumps(assistant.seen, ensure_ascii=False).replace(" ", "")
    assert sent.count("1200") >= 16


OCR_READY = all(map(shutil.which, ("tesseract", "ocrmypdf")))


@pytest.mark.skipif(not OCR_READY, reason="OCRmyPDF ou Tesseract absent")
def test_a_scan_of_four_pages_keeps_its_figures(tmp_path: Path, assistant: Any) -> None:
    pdf = _scanned(tmp_path / "scan.pdf", STATEMENTS)
    summary = _summarize(pdf, tmp_path, engine="ocrmypdf", ocr_language="eng")
    assert _holds_every_figure(_by_page(summary, "scan"))


def test_a_silent_page_is_announced(tmp_path: Path, assistant: Any) -> None:
    summary = _summarize(_written(tmp_path / "trou.pdf", (TIDE, "", LIGHT)), tmp_path)
    pages = _by_page(summary, "trou")
    assert len(pages) == 3 and "Aucun texte lisible" in pages[1] and "47 mètres" in pages[2]


def test_a_damaged_page_does_not_take_the_others(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    whole = PageObject.extract_text

    def fails_on_the_first(page: PageObject) -> str:
        if page.page_number == 0:
            raise ValueError("page abîmée")
        return whole(page)

    monkeypatch.setattr(PageObject, "extract_text", fails_on_the_first)
    output = write_pdf_text_as_markdown(_written(tmp_path / "livre.pdf"), tmp_path / "livre.md")
    text = output.read_text(encoding="utf-8")
    assert "# Page 1\n\n[Aucun texte lisible" in text and "47 mètres" in text


def test_assistant_down_keeps_the_local_work_then_a_new_run_finishes(
    tmp_path: Path, assistant: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("time.sleep", lambda _: None)
    pdf = _written(tmp_path / "livre.pdf")
    assistant.down = True
    summary = _summarize(pdf, tmp_path)
    error = summary.with_name("livre.summary-error.json")
    assert error.exists() and summary.with_name("livre.transcription.md").exists()
    assistant.down = False
    _summarize(pdf, tmp_path, overwrite=True)
    assert not error.exists() and ANSWER.splitlines()[0] in summary.read_text(encoding="utf-8")


def _damaged(kind: str, folder: Path) -> Path:
    path = folder / f"{kind}.pdf"
    whole = _written(folder / "entier.pdf")
    if kind == "protege":
        aes = pymupdf.PDF_ENCRYPT_AES_256
        pymupdf.open(whole).save(path, encryption=aes, user_pw="a", owner_pw="b")
    elif kind == "sans_page":
        with path.open("wb") as target:
            PdfWriter().write(target)
    else:
        content = whole.read_bytes()
        path.write_bytes({"coupe": content[: len(content) // 2], "vide": b"", "faux": b"non"}[kind])
    return path


@pytest.mark.parametrize(
    ("kind", "message"),
    [
        ("protege", "mot de passe"),
        ("coupe", "incomplet"),
        ("vide", "incomplet"),
        ("faux", "n'est pas un PDF"),
        ("sans_page", "aucune page"),
    ],
)
def test_unusable_file_is_named_and_costs_nothing(
    kind: str, message: str, tmp_path: Path, assistant: Any
) -> None:
    with pytest.raises(RuntimeError, match=message):
        _summarize(_damaged(kind, tmp_path), tmp_path / "sortie")
    assert assistant.seen == []
    assert not list((tmp_path / "sortie").rglob(f"{kind}*.md"))


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg absent")
def test_real_video_gives_its_subtitles_through_yt_dlp(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    web = tmp_path / "web"
    web.mkdir()
    source = "ffmpeg -loglevel error -f lavfi -i color=s=160x120:d=2 -f hls image.m3u8"
    subprocess.run(source.split(), cwd=web, check=True)
    (web / "fr.vtt").write_text(f"WEBVTT\n\n00:00.000 --> 00:02.000\n{LIGHT}\n", encoding="utf-8")
    (web / "fr.m3u8").write_text("#EXTM3U\n#EXTINF:2,\nfr.vtt\n#EXT-X-ENDLIST\n")
    (web / "phare.m3u8").write_text(
        '#EXTM3U\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="fr",LANGUAGE="fr",URI="fr.m3u8"\n'
        '#EXT-X-STREAM-INF:BANDWIDTH=90000,SUBTITLES="s"\nimage.m3u8\n'
    )

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *_: Any) -> None: ...

    monkeypatch.setenv("no_proxy", "127.0.0.1")
    server = _serve(partial(Quiet, directory=str(web)))
    try:
        extractor = composition.YouTubeExtractor(tmp_path / "cache")
        video = extractor.get_video_info(f"http://127.0.0.1:{server.server_port}/phare.m3u8")
        subtitles = extractor.download_subtitles(video.url, video.slug)
    finally:
        server.shutdown()
    assert video.title == "phare" and "312 000 francs" in subtitles.read_text(encoding="utf-8")
