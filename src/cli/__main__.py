"""`python -m src.cli` : chaque import enregistre ses commandes, dans l'ordre affiché par --help."""

from src.cli import (  # isort: skip
    youtube_commands,  # noqa: F401
    pdf_commands,  # noqa: F401
    evidence_commands,  # noqa: F401
    maintenance_commands,  # noqa: F401
)
from src.cli.app import app

if __name__ == "__main__":
    app()
