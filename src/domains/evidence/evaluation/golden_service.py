"""Noter un fichier de preuves."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.domains.evidence.evaluation.golden_rules import evaluate_sidecar_against_golden_set
from src.storage.json_repository import read_json


def evaluate_sidecar_file(sidecar_path: Path, annotation_dir: Path) -> dict[str, Any]:
    return evaluate_sidecar_against_golden_set(read_json(sidecar_path), annotation_dir)
