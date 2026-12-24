"""Fichiers de preuves : JSON, textes, copies, et empreinte du PDF d'origine."""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from typing import Any

from pypdf import PdfReader

from src.domains.evidence import DocumentManifest, GoldenAnnotation
from src.storage.json_repository import read_json, sha256_file, write_json


class EvidenceRepository:
    def __init__(self, annotations: Path) -> None:
        self.annotations_folder = annotations

    def fingerprint(self, pdf_path: Path) -> DocumentManifest:
        stat = pdf_path.stat()
        digest = sha256_file(pdf_path)
        slug = re.sub(r"[^a-z0-9]+", "-", pdf_path.stem.lower()).strip("-") or "pdf"
        return DocumentManifest(
            document_id=f"{slug}-{digest[:12]}",
            source_file=str(pdf_path.resolve()),
            sha256=digest,
            page_count=len(PdfReader(str(pdf_path)).pages),
            byte_size=stat.st_size,
            modified_ns=stat.st_mtime_ns,
        )

    def assert_unchanged(self, manifest: DocumentManifest, pdf_path: Path) -> None:
        same_size = pdf_path.stat().st_size == manifest.byte_size
        if not same_size or sha256_file(pdf_path) != manifest.sha256:
            raise RuntimeError("The source PDF changed while it was being processed.")

    def annotations(self) -> list[GoldenAnnotation]:
        found: list[GoldenAnnotation] = []
        for path in sorted(self.annotations_folder.glob("*.json")):
            payload = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(payload, dict):
                found.append(GoldenAnnotation(path=path, payload=payload))
        return found

    def sha256(self, path: Path) -> str:
        return sha256_file(path)

    def read_json(self, path: Path) -> dict[str, Any]:
        return read_json(path)

    def write_json(self, path: Path, value: Any) -> Path:
        return write_json(path, value)

    def write_text(self, path: Path, text: str) -> Path:
        """Remplace le fichier en une fois : une coupure ne laisse pas un fichier tronqué."""
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(path.suffix + ".tmp")
        temporary.write_text(text, encoding="utf-8")
        temporary.replace(path)
        return path

    def copy(self, source: Path, target: Path) -> Path:
        shutil.copy2(source, target)
        return target

    def exists(self, path: Path) -> bool:
        return path.is_file()
