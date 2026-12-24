"""Synthèse d'un document, en une fois ou par parties."""

from __future__ import annotations

from pathlib import Path

from src.domains.models import (
    LLMClient,
    ModelConfig,
    count_tokens,
    split_markdown_by_tokens,
)
from src.domains.summaries.frontmatter_rules import frontmatter_pdf
from src.domains.summaries.reading_instructions import (
    CHUNK_SYNTHESIS_INSTRUCTIONS,
    FINAL_SYNTHESIS_INSTRUCTIONS,
    NEUTRAL_READING_INSTRUCTIONS,
    TARGETED_READING_INSTRUCTIONS,
)
from src.domains.summaries.summary_contract import SummaryTools


class PdfSummarizer:
    def __init__(self, tools: SummaryTools) -> None:
        self.tools = tools

    def summarize(
        self,
        title: str,
        source_file: str,
        markdown: str,
        output_path: Path,
        instruction: str | None = None,
    ) -> tuple[Path, str]:
        client = self.tools.client()
        prompt = self.tools.prompt + _reading_instructions(instruction)
        token_count = count_tokens(markdown)
        model = self.tools.router.for_pdf(token_count)
        if token_count <= model.max_input_tokens:
            summary, model_name = client.generate(prompt, markdown, model), model.model
        else:
            summary, model_name = self._by_parts(client, prompt, markdown, model)
        text = f"{frontmatter_pdf(title, source_file)}\n{summary.strip()}\n"
        return self.tools.write_text(output_path, text), model_name

    def _by_parts(
        self, client: LLMClient, prompt: str, markdown: str, model: ModelConfig
    ) -> tuple[str, str]:
        """Chaque partie est résumée seule, puis les synthèses partielles sont fusionnées."""
        parts = split_markdown_by_tokens(markdown, model.max_input_tokens)
        partial = [
            client.generate(
                prompt,
                f"{CHUNK_SYNTHESIS_INSTRUCTIONS}\n\n"
                f"PARTIE {part.index + 1}/{len(parts)}\n\n"
                f"{part.text}",
                model,
            )
            for part in parts
        ]
        final_model = self.tools.router.for_pdf(count_tokens("\n\n".join(partial)), True)
        merged = "\n\n---\n\n".join(partial)
        summary = client.generate(
            prompt,
            f"{FINAL_SYNTHESIS_INSTRUCTIONS}\n\nSYNTHESES PARTIELLES A FUSIONNER :\n\n{merged}",
            final_model,
        )
        return summary, f"{model.model} + {final_model.model}"


def _reading_instructions(instruction: str | None) -> str:
    if not instruction or not instruction.strip():
        return "\n\n---\n\n" + NEUTRAL_READING_INSTRUCTIONS
    return (
        f"\n\n---\n\n{TARGETED_READING_INSTRUCTIONS}"
        f"\n\nCONSIGNE UTILISATEUR :\n{instruction.strip()}"
    )
