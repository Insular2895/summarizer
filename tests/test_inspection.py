"""Une page demandée par une personne : zone manuelle, élément choisi, erreurs claires."""

from __future__ import annotations

from pathlib import Path

import pytest

from src.domains.evidence import BoundingBox, evaluate_regression_manifest
from tests.characterization.fakes import fixed_pdf
from tests.characterization.test_characterization import PAGES
from tests.engine import TOOLS, inspect_element


def test_a_manual_area_and_a_named_element(tmp_path: Path) -> None:
    pdf = tmp_path / "livre.pdf"
    pdf.write_bytes(fixed_pdf([["Une phrase simple et assez longue pour etre lue."] * 4, PAGES[1]]))
    area = BoundingBox(50, 50, 300, 200)
    packet = inspect_element(pdf, 1, tmp_path / "preuves", bbox=area, dpi=72)
    assert packet.name == "p000001-manual-crop"
    assert (packet / "next_page.png").exists()
    with pytest.raises(RuntimeError, match="provide a bbox"):
        inspect_element(pdf, 1, tmp_path / "preuves", dpi=72)
    with pytest.raises(ValueError, match="between 1 and 2"):
        inspect_element(pdf, 3, tmp_path / "preuves")
    name = "p000002-table-1-1"
    chosen = inspect_element(pdf, 2, tmp_path / "preuves", element_id=name, dpi=72)
    assert chosen.name == name
    assert (chosen / "previous_page.png").exists()
    with pytest.raises(ValueError, match="Available: p000002-table-1-1"):
        inspect_element(pdf, 2, tmp_path / "preuves", element_id="autre", dpi=72)


def test_a_source_changed_during_the_work_is_detected(tmp_path: Path) -> None:
    pdf = tmp_path / "livre.pdf"
    pdf.write_bytes(fixed_pdf(PAGES))
    manifest = TOOLS.store.fingerprint(pdf)
    pdf.write_bytes(fixed_pdf(PAGES[:1]))
    with pytest.raises(RuntimeError, match="changed while"):
        TOOLS.store.assert_unchanged(manifest, pdf)


def test_the_difficult_cases_list_reports_every_gap() -> None:
    case = {"id": "G01", "difficulty": "autre", "status": "prévu", "tests": []}
    report = evaluate_regression_manifest({"cases": [case, case, "bruit", {"id": "G99"}]})
    for error in (
        "difficulty_mismatch:G01",
        "not_covered:G01",
        "missing_tests:G01",
        "duplicate_case:G01",
        "invalid_case_row",
        "unexpected_case:G99",
        "missing_case:G02",
    ):
        assert error in report["errors"]
    with pytest.raises(ValueError):
        evaluate_regression_manifest({"cases": None})
