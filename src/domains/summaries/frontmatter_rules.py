"""L'en-tête des fichiers Markdown produits."""

from __future__ import annotations


def frontmatter_video(title: str, url: str) -> str:
    return f"""---
title: "{_escape(title)}"
source_type: "youtube"
url: "{_escape(url)}"
content_value: "non précisé"
technical_level: "non précisé"
bullshit_risk: "non précisé"
graphipy_ready: true
tags:
  - video
---
"""


def frontmatter_pdf(title: str, source_file: str) -> str:
    return f"""---
title: "{_escape(title)}"
source_type: "pdf"
source_file: "{_escape(source_file)}"
domain: "non précisé"
technical_level: "non précisé"
content_value: "non précisé"
bullshit_risk: "non précisé"
graphipy_ready: true
tags:
  - pdf
  - livre
---
"""


def _escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')
