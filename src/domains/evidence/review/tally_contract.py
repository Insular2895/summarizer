"""Le décompte des vérifications visuelles d'un document."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class ReviewTally:
    """`attempts` compte les éléments soumis ; `requests` compte les requêtes envoyées."""

    attempts: int = 0
    requests: int = 0
    successes: int = 0
    failures: int = 0
    stopped_because: str | None = None
    errors: list[dict[str, str]] = field(default_factory=list)
    fallback_requests: int = 0
