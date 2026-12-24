from pathlib import Path

from src.domains.videos.subtitle_rules import subtitle_to_text


def test_convert_srt_to_text() -> None:
    text = subtitle_to_text(Path("tests/fixtures/sample.srt").read_text(encoding="utf-8"))

    assert text == "Bonjour tout le monde.\nVoici une idée importante.\n"


def test_vtt_cleanup_removes_tags_and_consecutive_duplicates() -> None:
    text = Path("tests/fixtures/sample.vtt").read_text(encoding="utf-8")

    assert subtitle_to_text(text) == "Bonjour\nDeuxième phrase.\n"
