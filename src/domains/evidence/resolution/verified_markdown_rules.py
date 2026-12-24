"""Le Markdown qui ne montre que les valeurs validées par une personne."""

from __future__ import annotations

import json
from typing import Any

HEADER = """\
# Extraction technique canonique vérifiée

> Seuls les éléments portant le statut `human_verified` sont canoniques ici.
> L'OCR brut et les lectures machine restent dans le sidecar pour l'audit.
"""


def verified_markdown(sidecar: dict[str, Any]) -> str:
    manifest = sidecar.get("manifest", {})
    elements = [value for value in sidecar.get("elements", []) if isinstance(value, dict)]
    verified = [element for element in elements if _is_verified(element)]
    lines = [
        *HEADER.splitlines(),
        "",
        f"- Document : `{manifest.get('document_id', '')}`",
        f"- SHA-256 : `{manifest.get('sha256', '')}`",
        "",
    ]
    for element in verified:
        lines += _section(element)
    if not verified:
        lines += ["Aucun élément n'a encore été validé humainement.", ""]
    lines += _unresolved([element for element in elements if not _is_verified(element)])
    return "\n".join(lines).rstrip() + "\n"


def _is_verified(element: dict[str, Any]) -> bool:
    canonical = element.get("canonical_extraction")
    return element.get("status") == "human_verified" and isinstance(canonical, dict)


def _section(element: dict[str, Any]) -> list[str]:
    canonical = element["canonical_extraction"]
    page = canonical.get("page", element.get("page", {}))
    return [
        f"## {element.get('element_id')}",
        "",
        f"- Page PDF : {page.get('pdf_page_number', 'inconnue')}",
        f"- Page imprimée : {page.get('printed_page_normalized') or 'non validée'}",
        f"- Type : `{element.get('element_type')}`",
        f"- Revue : `{canonical.get('review_id')}`",
        "",
        *_render_structure(canonical.get("structure", {})),
        "",
    ]


def _unresolved(elements: list[dict[str, Any]]) -> list[str]:
    if not elements:
        return []
    return [
        "## Éléments non canoniques",
        "",
        "Ces éléments restent exclus de tout usage quantitatif :",
        "",
        *[f"- `{item.get('element_id')}` — `{item.get('status', 'unknown')}`" for item in elements],
        "",
    ]


def _render_structure(structure: Any) -> list[str]:
    if not isinstance(structure, dict):
        return _json_block(structure)
    caption, content = structure.get("caption"), structure.get("content")
    lines = [f"**{caption}**", ""] if caption else []
    if isinstance(content, list):
        for item in content:
            lines += _render_item(item)
    elif isinstance(structure.get("columns"), list) and isinstance(structure.get("rows"), list):
        lines += _render_markdown_table(structure["columns"], structure["rows"])
    return lines or _json_block(structure)


def _render_item(item: Any) -> list[str]:
    if not isinstance(item, dict):
        return []
    if item.get("type") == "text_block" and item.get("text"):
        return [str(item["text"]), ""]
    if item.get("type") == "table":
        return [*_render_markdown_table(item.get("headers"), item.get("data")), ""]
    return []


def _render_markdown_table(headers: Any, rows: Any) -> list[str]:
    if not isinstance(headers, list) or not headers or not isinstance(rows, list):
        return _json_block({"headers": headers, "data": rows})
    width = len(headers)
    body = [_table_row(row, width) for row in rows if isinstance(row, list)]
    return [_table_row(headers, width), "| " + " | ".join(["---"] * width) + " |", *body]


def _table_row(values: list[Any], width: int) -> str:
    cells = [_markdown_cell(value) for value in values]
    cells += [""] * max(0, width - len(cells))
    return "| " + " | ".join(cells[:width]) + " |"


def _markdown_cell(value: Any) -> str:
    return str(value).replace("|", "\\|").replace("\n", "<br>")


def _json_block(value: Any) -> list[str]:
    return ["```json", json.dumps(value, ensure_ascii=False, indent=2), "```"]
