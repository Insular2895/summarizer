"""Envoi JSON commun aux fournisseurs sans SDK. Une fonction = une requête réelle."""

from __future__ import annotations

import http.client
import json
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from src.domains.costs.call_meter_service import CallMeter, OpenCall
from src.domains.costs.cost_contract import CallRequest, TokenUsage
from src.domains.costs.price_rules import text_tokens_at_most
from src.llm.metering import is_local

# Une image n'a pas de taille en jetons connue d'avance ; les fournisseurs restent en dessous.
IMAGE_TOKENS_AT_MOST = 10_000


# Délai dépassé, connexion coupée, réponse tronquée ou illisible : URLError est un OSError.
TRANSPORT_ERRORS = (OSError, http.client.HTTPException, json.JSONDecodeError)


def input_tokens_at_most(text: str, image_paths: list[Path] | None = None) -> int:
    return text_tokens_at_most(text) + IMAGE_TOKENS_AT_MOST * len(image_paths or [])


def post_json(
    meter: CallMeter,
    call: CallRequest,
    url: str,
    payload: dict[str, Any],
    headers: dict[str, str],
    timeout: int,
    usage_keys: tuple[str, str],
) -> Any:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", **headers},
        method="POST",
    )
    with meter.attempt(call, local=is_local(url)) as opened:
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                raw = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            if error.code < 500:
                opened.rejected()
            raise
        _record_usage(opened, raw, usage_keys)
    return raw


def _record_usage(opened: OpenCall, raw: Any, keys: tuple[str, str]) -> None:
    usage = raw.get("usage") if isinstance(raw, dict) else None
    if isinstance(usage, dict) and all(isinstance(usage.get(key), int) for key in keys):
        opened.used(TokenUsage(usage[keys[0]], usage[keys[1]]))
