"""What Summariz does today, seen from its command line only.

Nothing here imports `src`: the same file runs before and after a reorganisation.
Accept a wanted change with UPDATE_REFERENCE=1, then review the diff of reference.json.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from tests.characterization.fakes import FakeProvider, fixed_pdf

HERE = Path(__file__).resolve().parent
PROJECT = Path(os.environ.get("SUMMARIZ_ROOT", HERE.parents[1]))
REFERENCE = HERE / "reference.json"
PARTS = ("src", "config", "prompts", "schemas", "tests/golden")
FIXED_TIME = 1_700_000_000 * 10**9
PROSE = "The option seller keeps the premium while the hedge follows the price of the underlying."
PAGES = [
    ["Chapter 1 Option greeks", PROSE, PROSE, "The delta measures the change of the option price."],
    [
        "TABLE 1.1 Greeks by strike",
        "Strike Delta Gamma",
        "100 0.52 0.041",
        "110 0.31 0.035",
        PROSE,
        PROSE,
        "2 x 0.50 = 1.00",
    ],
]


class Workspace:
    """A disposable copy, so that a run never touches the real output."""

    def __init__(self, root: Path, provider: FakeProvider) -> None:
        self.root, self.provider = root, provider
        self.settings: dict[str, str] = {}
        for part in PARTS:
            shutil.copytree(
                PROJECT / part, root / part, ignore=shutil.ignore_patterns("__pycache__")
            )
        book = root / "book.pdf"
        book.write_bytes(fixed_pdf(PAGES))
        os.utime(book, ns=(FIXED_TIME, FIXED_TIME))  # the manifest records it

    def run(self, *arguments: str, answer: str = "") -> subprocess.CompletedProcess[str]:
        clean = {
            key: value
            for key, value in os.environ.items()
            if not key.startswith(("LLM_", "GEMINI_", "GITHUB_", "FORCE_COLOR"))
            and not key.endswith(("API_KEY", "_PROXY", "_proxy"))
        }
        # The closed proxy proves that nothing leaves the machine and fixes the token count.
        settings = {
            "LLM_PROVIDER": "openai_compatible",
            "LLM_BASE_URL": self.provider.url,
            "LLM_API_KEY": "local-test",
            "HTTPS_PROXY": "http://127.0.0.1:9",
            "NO_PROXY": "127.0.0.1",
            "COLUMNS": "200",
            "NO_COLOR": "1",
            "TIKTOKEN_CACHE_DIR": str(self.root / "no-tokenizer"),
        }
        return subprocess.run(
            [sys.executable, "-m", "src.cli", *arguments],
            cwd=self.root,
            env=clean | settings | self.settings,
            input=answer,
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )

    def files(self) -> dict[str, Any]:
        """Written text in full. Images by name: their bytes depend on the renderer version."""
        written = sorted(
            path
            for folder in ("output", "cache")
            for path in (self.root / folder).rglob("*")
            if path.is_file()
        )
        return {
            path.relative_to(self.root).as_posix(): (
                "image" if path.suffix == ".png" else self.stable(path.read_text(encoding="utf-8"))
            )
            for path in written
        }

    def stable(self, text: str) -> str:
        text = text.replace(str(self.root.resolve()), "<ROOT>")
        text = re.sub(r'"call_id": "[0-9a-f]{32}"', '"call_id": "<ID>"', text)
        return re.sub(r"\d{4}-\d\d-\d\dT[\d:.]+(?:Z|\+\d\d:\d\d)?", "<DATE>", text)


@pytest.fixture
def workspace(tmp_path: Path, request: pytest.FixtureRequest) -> Iterator[Workspace]:
    provider = FakeProvider(**getattr(request, "param", {}))
    yield Workspace(tmp_path / "summariz", provider)
    provider.close()


def compare(name: str, value: Any) -> None:
    references = json.loads(REFERENCE.read_text(encoding="utf-8")) if REFERENCE.exists() else {}
    if os.environ.get("UPDATE_REFERENCE"):
        references[name] = value
        REFERENCE.write_text(
            json.dumps(references, ensure_ascii=False, indent=1, sort_keys=True) + "\n",
            encoding="utf-8",
        )
    assert name in references, f"no reference for {name}"
    assert value == references[name]


def outcome(workspace: Workspace, result: subprocess.CompletedProcess[str]) -> dict[str, Any]:
    return {
        "exit": result.returncode,
        "calls": workspace.provider.calls,
        "files": workspace.files(),
    }


def pdf(workspace: Workspace, *options: str) -> subprocess.CompletedProcess[str]:
    return workspace.run("pdf", "--file", "book.pdf", "--engine", "text", *options)


def shrink_models(workspace: Workspace, limit: int) -> None:
    models = workspace.root / "config/models.yaml"
    models.write_text(
        re.sub(
            r"max_input_tokens: \d+",
            f"max_input_tokens: {limit}",
            models.read_text(encoding="utf-8"),
        ),
        encoding="utf-8",
    )


def test_pdf_with_evidence_and_visual_review(workspace: Workspace) -> None:
    compare("pdf_evidence", outcome(workspace, pdf(workspace)))


def test_pdf_without_evidence_follows_the_instruction(workspace: Workspace) -> None:
    result = pdf(
        workspace,
        "--no-technical-evidence",
        "--instruction",
        "Compare delta et gamma",
        "--export-graphipy",
    )
    compare("pdf_instruction", outcome(workspace, result))


def test_long_pdf_is_cut_then_merged(workspace: Workspace) -> None:
    shrink_models(workspace, 60)
    compare("pdf_long", outcome(workspace, pdf(workspace, "--no-technical-evidence")))


@pytest.mark.parametrize("workspace", [{"failure": 429}], indirect=True)
def test_provider_refusal_keeps_the_local_work(workspace: Workspace) -> None:
    compare("pdf_refused", outcome(workspace, pdf(workspace)))


@pytest.mark.parametrize("workspace", [{"first_review_invalid": True}], indirect=True)
def test_invalid_review_is_asked_again(workspace: Workspace) -> None:
    compare("pdf_review_repaired", outcome(workspace, pdf(workspace)))


def test_existing_summary_is_never_replaced_silently(workspace: Workspace) -> None:
    assert pdf(workspace, "--no-technical-evidence").returncode == 0
    before = workspace.files()
    refused = pdf(workspace, "--no-technical-evidence")
    assert refused.returncode != 0
    assert workspace.files() == before
    assert len(workspace.provider.calls) == 1


def test_local_transcripts_are_summarised_then_resumed(workspace: Workspace) -> None:
    folder = workspace.root / "transcripts"
    folder.mkdir()
    for name in ("Delta explained.en", "Gamma explained.en"):
        (folder / f"{name}.txt").write_text(f"{name}. {PROSE}\n", encoding="utf-8")
    first = workspace.run("run-youtube", "transcripts", "--focus", "Risque")
    compare("transcripts", outcome(workspace, first))
    calls = len(workspace.provider.calls)
    assert workspace.run("run-youtube", "transcripts", "--focus", "Risque").returncode == 0
    assert len(workspace.provider.calls) == calls


def test_a_billable_call_without_price_is_never_sent(workspace: Workspace) -> None:
    """Le travail local reste complet, et rien ne part vers le fournisseur."""
    workspace.settings["LLM_BASE_URL"] = "http://provider.invalid/v1"
    result = pdf(workspace)
    files = workspace.files()
    assert result.returncode == 0
    assert "prix inconnu" in files["output/books/book.summary-error.json"]
    assert "output/books/book.transcription.md" in files
    assert "status: summary_unavailable" in files["output/books/book.md"]
    quality = json.loads(files["output/books/book.quality.json"])
    assert quality["gemini_calls"] == 0
    assert quality["gemini_circuit_reason"] == "cost_refused"
    assert "cache/jobs/gemini_usage.jsonl" not in files


def test_cleaning_the_cache_keeps_the_spending_log(workspace: Workspace) -> None:
    assert pdf(workspace, "--no-technical-evidence").returncode == 0
    log = workspace.files()["cache/jobs/gemini_usage.jsonl"]
    assert workspace.run("cleanup", "--cache").returncode == 0
    remaining = {name: text for name, text in workspace.files().items() if name[:5] == "cache"}
    assert remaining == {"cache/jobs/gemini_usage.jsonl": log}


def test_dry_run_writes_and_asks_nothing(workspace: Workspace) -> None:
    result = pdf(workspace, "--dry-run")
    assert result.returncode == 0
    assert workspace.provider.calls == []
    assert workspace.files() == {}


def scanned_pdf(path: Path) -> None:
    """The same page as an image only: nothing can be read without OCR."""
    import fitz

    source = fitz.open(stream=fixed_pdf(PAGES), filetype="pdf")
    scan = fitz.open()
    for page in source:
        picture = page.get_pixmap(dpi=200)
        scan.new_page(width=page.rect.width, height=page.rect.height).insert_image(
            page.rect, pixmap=picture
        )
    scan.save(path, garbage=4, deflate=True, no_new_id=True)


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="Tesseract is not installed")
def test_real_ocr_reads_words_numbers_and_page(workspace: Workspace) -> None:
    """The engine version may move a pixel, never a value or a page."""
    scanned_pdf(workspace.root / "scan.pdf")
    result = workspace.run("pdf-evidence-inspect", "scan.pdf", "--pdf-page", "2", "--dpi", "150")
    assert result.returncode == 0, result.stdout
    packet = next((workspace.root / "cache" / "pdf_evidence_inspection").rglob("p000002-table-*"))
    text = (packet / "ocr_text.txt").read_text(encoding="utf-8")
    metadata = json.loads((packet / "metadata.json").read_text(encoding="utf-8"))
    assert "Greeks by strike" in text
    assert metadata["element_type"] == "table"
    assert metadata["pdf_page_number"] == 2
    assert metadata["ocr_text_source"] == "tesseract_ocr"


def test_command_names_and_options(workspace: Workspace) -> None:
    listing = workspace.run("--help").stdout
    commands = re.findall(r"^[│|]\s+([a-z][a-z-]+)\s", listing, re.M)
    options = {
        name: sorted(set(re.findall(r"--[a-z][a-z-]+", workspace.run(name, "--help").stdout)))
        for name in commands
    }
    assert len(commands) >= 10
    compare("commands", options)
