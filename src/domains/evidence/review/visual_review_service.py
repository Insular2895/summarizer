"""Demander une vérification visuelle, avec une seule relance si la réponse est inutilisable."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from src.domains.evidence.evidence_contract import DetectedElement
from src.domains.evidence.ports_contract import EvidenceStore
from src.domains.evidence.validation.review_schema_rules import validate_visual_review_response
from src.domains.models import LLMClient, LLMInvalidJsonError, ModelConfig

REPAIR_REQUEST = (
    "La réponse précédente était invalide. Recommence depuis les images et retourne "
    "uniquement le JSON strict demandé. Erreur de validation : "
)


class VisualReviewer:
    def __init__(
        self, client: LLMClient, model_config: ModelConfig, prompt: str, store: EvidenceStore
    ) -> None:
        self.client, self.model_config = client, model_config
        self.prompt, self.store = prompt, store

    def review(self, element: DetectedElement, packet: Path) -> dict[str, Any]:
        request = {
            "metadata": self.store.read_json(packet / "metadata.json"),
            "extraction_candidate": self.store.read_json(packet / "extraction_candidate.json"),
            "required_element_id": element.element_id,
            "required_output": "strict JSON object, no Markdown",
        }
        invalid: dict[str, Any] | None = None
        repaired = False
        try:
            value = self._ask(packet, json.dumps(request, ensure_ascii=False, indent=2))
            invalid = value
            validate_visual_review_response(value, element.element_id)
            invalid = None
        except (LLMInvalidJsonError, ValueError) as error:
            repaired = True
            if invalid is not None:
                self.store.write_json(packet / "gemini_review_invalid_attempt.json", invalid)
            again = REPAIR_REQUEST + str(error) + "\n\n" + json.dumps(request, ensure_ascii=False)
            value = self._ask(packet, again)
            validate_visual_review_response(value, element.element_id)
        self.store.write_json(packet / "gemini_review.json", value)
        self.store.write_json(
            packet / "gemini_review_metadata.json",
            {"repair_attempted": repaired, "invalid_attempt_preserved": invalid is not None},
        )
        return value

    def _ask(self, packet: Path, content: str) -> dict[str, Any]:
        images = [packet / "full_page_original.png", packet / "element_crop_normalized.png"]
        return self.client.generate_multimodal_json(self.prompt, content, images, self.model_config)
