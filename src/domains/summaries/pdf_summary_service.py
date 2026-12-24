"""Synthèse d'un document, en une fois ou par parties."""

from __future__ import annotations

from pathlib import Path

from src.config.paths import project_path
from src.domains.models.model_contract import LLMClient
from src.domains.models.routing_rules import ModelRouter
from src.domains.models.token_rules import count_tokens, split_markdown_by_tokens
from src.domains.summaries.frontmatter_rules import frontmatter_pdf
from src.domains.summaries.reading_instructions import (
    CHUNK_SYNTHESIS_INSTRUCTIONS,
    FINAL_SYNTHESIS_INSTRUCTIONS,
    NEUTRAL_READING_INSTRUCTIONS,
    TARGETED_READING_INSTRUCTIONS,
)
from src.providers.factory import create_llm_client
from src.storage.files_repository import ensure_dir


class PdfSummarizer:
    def __init__(
        self,
        client: LLMClient | None = None,
        router: ModelRouter | None = None,
        prompt_path: Path | None = None,
    ) -> None:
        self.client = client
        self.router = router or ModelRouter()
        self.prompt_path = prompt_path or project_path("prompts", "pdf_knowledge.md")

    def summarize(
        self,
        title: str,
        source_file: str,
        markdown: str,
        output_path: Path,
        instruction: str | None = None,
    ) -> tuple[Path, str]:
        client = self.client or create_llm_client()
        prompt = self.prompt_path.read_text(encoding="utf-8")
        if instruction and instruction.strip():
            prompt += (
                "\n\n---\n\n"
                + TARGETED_READING_INSTRUCTIONS
                + "\n\nCONSIGNE UTILISATEUR :\n"
                + instruction.strip()
            )
        else:
            prompt += "\n\n---\n\n" + NEUTRAL_READING_INSTRUCTIONS
        token_count = count_tokens(markdown)
        model = self.router.for_pdf(token_count)
        if token_count <= model.max_input_tokens:
            summary = client.generate(prompt, markdown, model)
            model_name = model.model
        else:
            chunk_model = self.router.for_pdf(token_count)
            chunks = split_markdown_by_tokens(markdown, chunk_model.max_input_tokens)
            chunk_summaries = [
                client.generate(
                    prompt,
                    (
                        f"{CHUNK_SYNTHESIS_INSTRUCTIONS}\n\n"
                        f"PARTIE {chunk.index + 1}/{len(chunks)}\n\n"
                        f"{chunk.text}"
                    ),
                    chunk_model,
                )
                for chunk in chunks
            ]
            final_model = self.router.for_pdf(count_tokens("\n\n".join(chunk_summaries)), True)
            summary = client.generate(
                prompt,
                f"{FINAL_SYNTHESIS_INSTRUCTIONS}\n\n"
                "SYNTHESES PARTIELLES A FUSIONNER :\n\n" + "\n\n---\n\n".join(chunk_summaries),
                final_model,
            )
            model_name = f"{chunk_model.model} + {final_model.model}"
        ensure_dir(output_path.parent)
        output_path.write_text(
            f"{frontmatter_pdf(title, source_file)}\n{summary.strip()}\n",
            encoding="utf-8",
        )
        return output_path, model_name
