"""Les sous-titres défilants ne doublent rien, et aucun nombre dit ne disparaît."""

from pathlib import Path

import pytest

from src.domains.videos.subtitle_rules import subtitle_to_text, subtitle_to_timed_text
from src.storage import output_repository, retention_repository


def test_a_number_said_alone_or_twice_stays() -> None:
    """Avant : un nombre seul passait pour un numéro, sa répétition pour un défilement."""
    srt = (
        "1\n00:00:00,000 --> 00:00:02,000\n1200\n\n"
        "2\n00:00:02,000 --> 00:00:04,000\n1200\n\n"
        "3\n00:00:04,000 --> 00:00:06,000\nNOTE bien ceci\n"
    )
    assert subtitle_to_text(srt).splitlines() == ["1200", "1200", "NOTE bien ceci"]


def test_scrolling_captions_are_written_once() -> None:
    vtt = (
        "WEBVTT\n\n00:00.000 --> 00:02.000\n \nil coûte 312 francs\n\n"
        "00:02.000 --> 00:02.010\nil coûte 312 francs\n \n\n"
        "00:02.010 --> 00:04.000\nil coûte 312 francs\net mesure 47 mètres\n"
    )
    assert subtitle_to_text(vtt).splitlines() == ["il coûte 312 francs", "et mesure 47 mètres"]


def test_a_plain_transcript_keeps_its_figures() -> None:
    assert subtitle_to_text("Total\n1200\n1200\n").splitlines() == ["Total", "1200", "1200"]


def test_each_line_keeps_its_time() -> None:
    srt = (
        "1\n00:00:01,500 --> 00:00:02,000\nBonjour\n\n2\n01:02:03,000 --> 01:02:04,000\n47 mètres\n"
    )
    assert subtitle_to_timed_text(srt) == "[00:00:01] Bonjour\n[01:02:03] 47 mètres\n"
    assert subtitle_to_timed_text("Texte sans heure\n") == ""


def test_the_timed_text_is_written_and_deleted_with_the_transcript(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(output_repository, "project_path", tmp_path.joinpath)
    monkeypatch.setattr(retention_repository, "ALLOWED_DELETE_ROOTS", (tmp_path,))
    store = output_repository.VideoRepository()
    store.save_transcript("phare", "Bonjour\n", "[00:00:01] Bonjour\n")
    store.save_transcript("sans-heure", "Bonjour\n", "")
    names = sorted(path.name for path in tmp_path.rglob("*.*"))
    assert names == ["phare.horodatage.md", "phare.txt", "sans-heure.txt"]
    store.delete_transcript("phare")
    assert [path.name for path in tmp_path.rglob("*.*")] == ["sans-heure.txt"]
