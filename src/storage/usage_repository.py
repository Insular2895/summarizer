"""Journal des appels, une ligne JSON par écriture, partagé entre les processus.

Une ligne sans `call_id` vient d'une version antérieure : elle compte pour un appel terminé.
"""

from __future__ import annotations

import json
import os
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import asdict, fields
from pathlib import Path
from typing import Any

from src.domains.costs.cost_contract import CallRecord

try:
    import fcntl
except ImportError:  # pragma: no cover - Windows
    fcntl = None  # type: ignore[assignment]

FIELDS = {field.name for field in fields(CallRecord)}


class UsageRepository:
    def __init__(self, path: Path) -> None:
        self.path = path

    def reserve(self, record: CallRecord, check: Callable[[list[CallRecord]], None]) -> None:
        with self._locked():
            check(self.records())
            self._append(record)

    def settle(self, record: CallRecord) -> None:
        with self._locked():
            self._append(record)

    def records(self) -> list[CallRecord]:
        """La dernière écriture d'un appel remplace sa réservation."""
        if not self.path.exists():
            return []
        calls: dict[str, CallRecord] = {}
        for number, line in enumerate(self.path.read_text(encoding="utf-8").splitlines()):
            if line.strip():
                record = _record(json.loads(line))
                calls[record.call_id or f"line-{number}"] = record
        return list(calls.values())

    def _append(self, record: CallRecord) -> None:
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(asdict(record), ensure_ascii=False) + "\n")
            handle.flush()
            os.fsync(handle.fileno())

    @contextmanager
    def _locked(self) -> Iterator[None]:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.with_suffix(".lock").open("w") as handle:
            if fcntl is not None:
                fcntl.flock(handle, fcntl.LOCK_EX)
            yield


def _record(raw: Any) -> CallRecord:
    if not isinstance(raw, dict):
        raise ValueError("Une ligne du journal des appels n'est pas un objet JSON.")
    known = {key: value for key, value in raw.items() if key in FIELDS}
    defaults = {"operation": "generate", "status": "unknown"}
    counts = {"input_tokens": 0, "output_tokens": 0, "max_output_tokens": 0}
    return CallRecord(**{**defaults, **counts, **known})
