"""Ouvrir un fichier avec l'application de l'ordinateur."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path


def open_with_desktop(path: Path) -> None:
    if sys.platform == "darwin":
        subprocess.run(["open", str(path)], check=False)
    elif sys.platform.startswith("linux"):
        subprocess.run(["xdg-open", str(path)], check=False)
