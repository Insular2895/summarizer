# ruff: noqa: E501 - the PDF bytes are easier to read on one line
"""A local AI provider and a fixed PDF: no network, no key, no cost."""

from __future__ import annotations

import hashlib
import json
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any


def _review(text: str, valid: bool) -> str:
    found = re.search(r'"required_element_id": "([^"]+)"', text)
    review: dict[str, Any] = {
        "element_id": found[1] if found else "",
        "media_readable": True,
        "observed_type": "table",
        "observed_rotation": 0,
        "structure": {},
        "disagreements": [],
        "ambiguous_regions": [],
        "missing_context": [],
        "confidence": {
            "visual_readability": 0.9,
            "table_structure": 0.9,
            "numeric": 0.9,
            "formula": None,
        },
        "recommended_status": "machine_verified_with_visual_check",
    }
    return json.dumps(review if valid else {"element_id": review["element_id"]})


class FakeProvider:
    """Answers like an OpenAI-compatible service and keeps every request it received."""

    def __init__(self, failure: int | None = None, first_review_invalid: bool = False) -> None:
        self.failure = failure
        self.first_review_invalid = first_review_invalid
        self.calls: list[dict[str, Any]] = []
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self._handler())
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server.server_address[1]}/v1"

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()

    def answer(self, payload: dict[str, Any]) -> str:
        content = payload["messages"][0]["content"]
        visual = isinstance(content, list)
        text = content[0]["text"] if visual else content
        digest = hashlib.sha256(text.encode()).hexdigest()[:16]
        self.calls.append(
            {
                "kind": "visual" if visual else "text",
                "model": payload["model"],
                "max_tokens": payload["max_tokens"],
                "temperature": payload["temperature"],
                "images": len(content) - 1 if visual else 0,
                "characters": len(text),
                "request": digest,
            }
        )
        if visual:
            reviews = sum(call["kind"] == "visual" for call in self.calls)
            return _review(text, valid=not (self.first_review_invalid and reviews == 1))
        return f"# Synthèse de référence\n\nRéponse à la demande {digest}."

    def _handler(self) -> type[BaseHTTPRequestHandler]:
        provider = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:
                payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                message = provider.answer(payload)
                body = json.dumps({"choices": [{"message": {"content": message}}]}).encode()
                self.send_response(provider.failure or 200)
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *_args: object) -> None:
                """Keep the test output readable."""

        return Handler


def fixed_pdf(pages: list[list[str]]) -> bytes:
    """The same bytes every time, so that the document identity never moves."""
    objects = ["<< /Type /Catalog /Pages 2 0 R >>"]
    kids = " ".join(f"{4 + 2 * index} 0 R" for index in range(len(pages)))
    objects += [
        f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    for index, lines in enumerate(pages):
        shown = " ".join(f"({line}) Tj T*" for line in lines)
        stream = f"BT /F1 11 Tf 16 TL 60 740 Td {shown} ET"
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * index} 0 R >>"
        )
        objects.append(f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream")
    output, offsets = "%PDF-1.4\n", []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output += f"{number} 0 obj\n{body}\nendobj\n"
    table = "".join(f"{offset:010} 00000 n \n" for offset in offsets)
    size = len(objects) + 1
    return (
        output
        + f"xref\n0 {size}\n0000000000 65535 f \n{table}trailer\n<< /Size {size} /Root 1 0 R >>\nstartxref\n{len(output)}\n%%EOF\n"
    ).encode("latin-1")
