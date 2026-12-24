"""Le Markdown qui ne montre que les valeurs validées par une personne."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def write_verified_markdown(path: Path, sidecar: dict[str, Any]) -> Path:
    manifest = sidecar.get("manifest", {})
    lines = [
        "# Extraction technique canonique vérifiée",
        "",
        "> Seuls les éléments portant le statut `human_verified` sont canoniques ici.",
        "> L'OCR brut et les lectures machine restent dans le sidecar pour l'audit.",
        "",
        f"- Document : `{manifest.get('document_id', '')}`",
        f"- SHA-256 : `{manifest.get('sha256', '')}`",
        "",
    ]
    verified_count = 0
    unresolved: list[str] = []
    for element in sidecar.get("elements", []):
        if not isinstance(element, dict):
            continue
        canonical = element.get("canonical_extraction")
        if element.get("status") != "human_verified" or not isinstance(canonical, dict):
            unresolved.append(
                f"- `{element.get('element_id')}` — `{element.get('status', 'unknown')}`"
            )
            continue
        verified_count += 1
        page = canonical.get("page", element.get("page", {}))
        lines.extend(
            [
                f"## {element.get('element_id')}",
                "",
                f"- Page PDF : {page.get('pdf_page_number', 'inconnue')}",
                f"- Page imprimée : {page.get('printed_page_normalized') or 'non validée'}",
                f"- Type : `{element.get('element_type')}`",
                f"- Revue : `{canonical.get('review_id')}`",
                "",
            ]
        )
        lines.extend(_render_structure(canonical.get("structure", {})))
        lines.append("")
    if not verified_count:
        lines.extend(["Aucun élément n'a encore été validé humainement.", ""])
    if unresolved:
        lines.extend(
            [
                "## Éléments non canoniques",
                "",
                "Ces éléments restent exclus de tout usage quantitatif :",
                "",
                *unresolved,
                "",
            ]
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    temporary.replace(path)
    return path


def _render_structure(structure: Any) -> list[str]:
    if not isinstance(structure, dict):
        return ["```json", json.dumps(structure, ensure_ascii=False, indent=2), "```"]
    lines: list[str] = []
    caption = structure.get("caption")
    if caption:
        lines.extend([f"**{caption}**", ""])
    content = structure.get("content")
    if isinstance(content, list):
        for item in content:
            if not isinstance(item, dict):
                continue
            if item.get("type") == "text_block" and item.get("text"):
                lines.extend([str(item["text"]), ""])
            elif item.get("type") == "table":
                lines.extend(_render_markdown_table(item.get("headers"), item.get("data")))
                lines.append("")
    elif isinstance(structure.get("columns"), list) and isinstance(structure.get("rows"), list):
        lines.extend(_render_markdown_table(structure["columns"], structure["rows"]))
    if not lines:
        lines.extend(["```json", json.dumps(structure, ensure_ascii=False, indent=2), "```"])
    return lines


def _render_markdown_table(headers: Any, rows: Any) -> list[str]:
    if not isinstance(headers, list) or not headers or not isinstance(rows, list):
        return [
            "```json",
            json.dumps({"headers": headers, "data": rows}, ensure_ascii=False, indent=2),
            "```",
        ]
    normalized_headers = [_markdown_cell(value) for value in headers]
    lines = [
        "| " + " | ".join(normalized_headers) + " |",
        "| " + " | ".join("---" for _ in normalized_headers) + " |",
    ]
    for row in rows:
        if isinstance(row, list):
            cells = [_markdown_cell(value) for value in row]
            cells += [""] * max(0, len(normalized_headers) - len(cells))
            lines.append("| " + " | ".join(cells[: len(normalized_headers)]) + " |")
    return lines


def _markdown_cell(value: Any) -> str:
    return str(value).replace("|", "\\|").replace("\n", "<br>")
