"""Un fournisseur HTTP local qui joue une suite de réponses, sans réseau ni coût."""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

OPENAI = {
    "choices": [{"message": {"content": '{"ok": true}'}}],
    "usage": {"prompt_tokens": 100, "completion_tokens": 20},
}
ANTHROPIC = {
    "content": [{"type": "text", "text": '{"ok": true}'}],
    "usage": {"input_tokens": 100, "output_tokens": 20},
}


class ScriptedProvider:
    """`answers` : codes HTTP, corps JSON, texte brut, ou "slow" pour dépasser le délai."""

    def __init__(self, *answers: Any) -> None:
        self.answers, self.received = list(answers), 0
        self.payloads: list[dict[str, Any]] = []
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self._handler())
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/v1"

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()

    def _handler(self) -> type[BaseHTTPRequestHandler]:
        provider = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:
                payload = self.rfile.read(int(self.headers["Content-Length"]))
                provider.payloads.append(json.loads(payload))
                answer = provider.answers[min(provider.received, len(provider.answers) - 1)]
                provider.received += 1
                if answer == "slow":
                    threading.Event().wait(1.5)
                    return
                self.send_response(answer if isinstance(answer, int) else 200)
                self.end_headers()
                body = answer if isinstance(answer, str) else json.dumps(answer)
                self.wfile.write(body.encode())

            def log_message(self, *_args: object) -> None:
                """Garder la sortie des tests lisible."""

        return Handler
