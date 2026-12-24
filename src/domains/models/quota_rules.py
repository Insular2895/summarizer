"""Reconnaître un quota épuisé."""

from __future__ import annotations


def is_quota_exhaustion(error: object) -> bool:
    message = str(error).lower()
    return (
        "resource_exhausted" in message
        or "quota exceeded" in message
        or "quota metric" in message
        or "free_tier_requests" in message
    )
