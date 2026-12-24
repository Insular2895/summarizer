"""La réponse de l'IA visuelle a-t-elle exactement la forme demandée ?"""

from __future__ import annotations

from typing import Any

from src.domains.evidence.evidence_contract import ElementType, ReviewStatus

REQUIRED_VISUAL_REVIEW_KEYS = {
    "element_id",
    "media_readable",
    "observed_type",
    "observed_rotation",
    "structure",
    "disagreements",
    "ambiguous_regions",
    "missing_context",
    "confidence",
    "recommended_status",
}


REQUIRED_CONFIDENCE_KEYS = {
    "visual_readability",
    "table_structure",
    "numeric",
    "formula",
}


REQUIRED_DISAGREEMENT_KEYS = {
    "location",
    "ocr_value",
    "visual_candidates",
    "preferred_candidate",
    "confidence",
    "reason",
}


ALLOWED_OBSERVED_TYPES = {element_type.value for element_type in ElementType} | {
    "non_technical",
    "text",
    "text_block",
    "paragraph",
}


ALLOWED_RECOMMENDATIONS = {
    ReviewStatus.MACHINE_VERIFIED_WITH_VISUAL_CHECK.value,
    ReviewStatus.NEEDS_VISUAL_REVIEW.value,
    ReviewStatus.HUMAN_REVIEW_REQUIRED.value,
    ReviewStatus.BLOCKED.value,
    ReviewStatus.IMAGE_ONLY.value,
}


def validate_visual_review_response(value: dict[str, Any], element_id: str) -> None:
    _check_keys(value)
    if value["element_id"] != element_id:
        raise ValueError(f"Gemini reviewed {value['element_id']!r}, expected {element_id!r}")
    _check_type(value, "media_readable", bool, "a boolean")
    _check_type(value, "disagreements", list, "a list")
    _check_observation(value)
    _check_confidence(value["confidence"])
    for index, disagreement in enumerate(value["disagreements"]):
        _check_disagreement(index, disagreement)


def _check_keys(value: dict[str, Any]) -> None:
    missing = REQUIRED_VISUAL_REVIEW_KEYS - value.keys()
    if missing:
        raise ValueError(f"Gemini JSON is missing required keys: {sorted(missing)}")
    extra = value.keys() - REQUIRED_VISUAL_REVIEW_KEYS
    if extra:
        raise ValueError(f"Gemini JSON has unexpected keys: {sorted(extra)}")


def _check_observation(value: dict[str, Any]) -> None:
    if value["observed_type"] not in ALLOWED_OBSERVED_TYPES:
        raise ValueError(f"Unsupported observed_type: {value['observed_type']!r}")
    if value["observed_rotation"] not in {0, 90, 180, 270}:
        raise ValueError("observed_rotation must be 0, 90, 180, or 270")
    _check_type(value, "structure", dict, "an object")
    for key in ("ambiguous_regions", "missing_context"):
        _check_type(value, key, list, "a list")
    if value["recommended_status"] not in ALLOWED_RECOMMENDATIONS:
        raise ValueError(f"Unsupported recommended_status: {value['recommended_status']!r}")


def _check_confidence(confidences: Any) -> None:
    if not isinstance(confidences, dict):
        raise ValueError("confidence must be an object")
    if set(confidences) != REQUIRED_CONFIDENCE_KEYS:
        raise ValueError(
            "confidence must contain exactly: " + ", ".join(sorted(REQUIRED_CONFIDENCE_KEYS))
        )
    for key, confidence in confidences.items():
        if confidence is not None and not _is_ratio(confidence):
            raise ValueError(f"confidence.{key} must be null or a number from 0 to 1")


def _check_disagreement(index: int, disagreement: Any) -> None:
    if not isinstance(disagreement, dict):
        raise ValueError(f"disagreements[{index}] must be an object")
    if set(disagreement) != REQUIRED_DISAGREEMENT_KEYS:
        raise ValueError(
            f"disagreements[{index}] must contain exactly: "
            + ", ".join(sorted(REQUIRED_DISAGREEMENT_KEYS))
        )
    if not isinstance(disagreement["visual_candidates"], list):
        raise ValueError(f"disagreements[{index}].visual_candidates must be a list")
    if not _is_ratio(disagreement["confidence"]):
        raise ValueError(f"disagreements[{index}].confidence must be from 0 to 1")


def _check_type(value: dict[str, Any], key: str, expected: type, label: str) -> None:
    if not isinstance(value[key], expected):
        raise ValueError(f"{key} must be {label}")


def _is_ratio(value: Any) -> bool:
    """Un booléen est un entier en Python ; ici ce n'est pas un nombre."""
    return isinstance(value, (int, float)) and not isinstance(value, bool) and 0 <= value <= 1
