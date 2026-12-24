"""Le contrat avec un programme hôte, joué comme le worker de Shell le ferait."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from src.integration.result_rules import micros
from tests.characterization.fakes import FakeProvider, fixed_pdf
from tests.characterization.test_characterization import PAGES, PROJECT

# Types de blocs que l'interface de Shell sait afficher (config/result.schema.ts).
SHELL_BLOCKS = {"text", "score", "table", "list", "file", "chart", "json", "warning"}


@pytest.fixture
def provider() -> Iterator[FakeProvider]:
    provider = FakeProvider()
    yield provider
    provider.close()


def _run(folder: Path, given: Any, url: str) -> tuple[int, dict[str, Any], str]:
    folder.mkdir(exist_ok=True)
    (folder / "livre.pdf").write_bytes(fixed_pdf(PAGES))
    payload = {"user_id": "u", "job_id": "j", "product_id": "summariz", "input": given}
    (folder / "input.json").write_text(json.dumps(payload), encoding="utf-8")
    environment = {
        **os.environ,
        "LLM_PROVIDER": "openai_compatible",
        "LLM_BASE_URL": url,
        "LLM_API_KEY": "local-test",
        "HTTPS_PROXY": "http://127.0.0.1:9",
        "NO_PROXY": "127.0.0.1",
    }
    files = ["--input", str(folder / "input.json"), "--output", str(folder / "output.json")]
    command = [sys.executable, "-m", "src.integration", *files]
    done = subprocess.run(command, cwd=PROJECT, env=environment, capture_output=True, text=True)
    return done.returncode, json.loads((folder / "output.json").read_text("utf-8")), done.stderr


def test_two_clients_get_their_result_and_share_nothing(
    tmp_path: Path, provider: FakeProvider
) -> None:
    given = {"file": "livre.pdf", "engine": "text", "visual_review": False}
    for client in ("a", "b"):
        code, result, _log = _run(tmp_path / client, given, provider.url)
        assert (code, result["status"]) == (0, "success")
        assert {block["type"] for block in result["blocks"]} <= SHELL_BLOCKS
        assert result["blocks"][1]["rows"][0][:3] == [2, "table", "1.1"]
        assert result["metadata"]["costMicros"] == 0
        for name in result["metadata"]["files"]:
            assert (tmp_path / client / name).exists()


def test_an_unavailable_ai_is_an_error_to_retry_with_the_local_work_kept(tmp_path: Path) -> None:
    given = {"file": "livre.pdf", "engine": "text", "technical_evidence": False}
    code, result, _log = _run(tmp_path / "a", given, "http://provider.invalid/v1")
    assert (code, result["error"]) == (2, "summary_unavailable")
    assert "output/books/livre.transcription.md" in result["metadata"]["files"]
    assert result["metadata"]["costMicros"] == 0


@pytest.mark.parametrize(
    ("given", "error"),
    [
        (None, "missing_input"),
        ({}, "missing_file"),
        ({"file": "absent.pdf"}, "missing_file"),
        ({"file": "../livre.pdf"}, "invalid_file"),
        ({"file": "/etc/passwd"}, "invalid_file"),
        ({"file": "livre.pdf", "engine": "magie"}, "invalid_option"),
        ({"file": "livre.pdf", "max_pages": True}, "invalid_option"),
        ({"file": "livre.pdf", "inconnu": 1}, "invalid_option"),
    ],
)
def test_a_bad_request_is_refused_before_any_work(tmp_path: Path, given: Any, error: str) -> None:
    code, result, log = _run(tmp_path / "a", given, "http://provider.invalid/v1")
    assert (code, result["error"], result["blocks"]) == (1, error, [])
    assert "passwd" not in log
    assert not (tmp_path / "a" / "output").exists()


def test_a_cost_is_never_rounded_down() -> None:
    assert [micros(cost) for cost in (0, 0.0025, 0.0000001)] == [0, 2500, 1]
