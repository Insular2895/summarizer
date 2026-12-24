"""`python -m src.integration --input demande.json --output reponse.json`

Codes de sortie, les mêmes que Shell : 0 succès, 1 panne ou demande invalide, 2 échec du travail.
Les fichiers produits vont dans le dossier de la demande : deux clients ne partagent rien.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path
from typing import Any

from src.composition import document_service, new_meter
from src.domains.costs import CallMeter
from src.domains.documents import DocumentRequest
from src.integration.payload_rules import PayloadError, document_request
from src.integration.result_rules import Result, document_result, failed_result

log = logging.getLogger("summariz")


def main() -> int:
    logging.basicConfig(level=logging.INFO, stream=sys.stderr)
    parser = argparse.ArgumentParser(description="Résume un PDF pour un programme hôte")
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    arguments = parser.parse_args()
    folder = arguments.input.resolve().parent
    try:
        request = document_request(_read(arguments.input), folder)
    except PayloadError as error:
        _write(arguments.output, failed_result(str(error)))
        return 1
    result = _summarize(request, folder)
    _write(arguments.output, result)
    return 0 if result["status"] == "success" else 2


def _summarize(request: DocumentRequest, folder: Path) -> Result:
    meter = new_meter()
    try:
        summary = document_service(log.info, folder, meter).summarize(request)
    except Exception as error:
        # Le type seulement : le message peut contenir l'entrée du client.
        log.error("échec : %s", type(error).__name__)
        return failed_result("document_unreadable", meter.spent_usd)
    return _collect(summary, folder, meter)


def _collect(summary: Path, folder: Path, meter: CallMeter) -> Result:
    books = summary.parent
    files = [path.relative_to(folder).as_posix() for path in sorted(books.iterdir())]
    if summary.with_suffix(".summary-error.json").exists():
        return failed_result("summary_unavailable", meter.spent_usd, files)
    sidecar = summary.with_suffix(".sidecar.json")
    evidence = json.loads(sidecar.read_text(encoding="utf-8")) if sidecar.exists() else None
    return document_result(summary.read_text(encoding="utf-8"), evidence, files, meter.spent_usd)


def _read(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise PayloadError("input_not_found") from None
    except ValueError:
        raise PayloadError("invalid_json") from None


def _write(path: Path, result: Result) -> None:
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
