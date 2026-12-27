"""Règle validée le 26 décembre : ne perdre aucune information. Dans le doute, elle reste."""

import pytest

from src.domains.documents.markdown_rules import UNREAD_PAGE, clean_markdown, is_usable_markdown


def pages(*bodies: str) -> str:
    return "\n\n".join(f"# Page {number}\n\n{body}" for number, body in enumerate(bodies, 1))


def on_page(cleaned: str, number: int) -> list[str]:
    after = cleaned.split(f"# Page {number}\n", 1)[1]
    return [line for line in after.split("\n# Page ")[0].splitlines() if line]


def test_notices_of_unread_pages_are_not_content() -> None:
    """Trois avis suffisaient à faire passer « 42 » pour un document lisible."""
    assert not is_usable_markdown(pages("42", *[UNREAD_PAGE] * 3))
    assert not is_usable_markdown(pages("42", *[UNREAD_PAGE] * 30))
    assert is_usable_markdown(pages("Texte lu. " * 25, UNREAD_PAGE))


def test_without_page_marks_only_blank_lines_go() -> None:
    markdown = "Book title\n# Chapitre\n\nPage 1\n\nTexte\nTexte\n\n\n\n## Suite\n- item"
    assert clean_markdown(markdown) == markdown.replace("\n\n\n\n", "\n\n") + "\n"


def test_an_amount_on_four_statements_stays_on_each_page() -> None:
    """Avant : « 1 200 » vu quatre fois disparaissait partout."""
    cleaned = clean_markdown(pages(*(f"Relevé {q}\n1 200\nPayé en {q}" for q in "ABCD")))
    assert cleaned.count("1 200") == 4
    assert [on_page(cleaned, n) for n in (1, 4)] == [
        ["Relevé A", "1 200", "Payé en A"],
        ["Relevé D", "1 200", "Payé en D"],
    ]


@pytest.mark.parametrize("edge", ["1 200", "Loyer : 1 200 €", "2024"])
def test_a_figure_at_the_edge_of_every_page_stays(edge: str) -> None:
    cleaned = clean_markdown(pages(*(f"{edge}\nTexte {q}\n{edge}" for q in "ABCD")))
    assert cleaned.count(edge) == 8


def test_identical_lines_in_a_row_stay() -> None:
    assert clean_markdown("Loyer\n1 200\n1 200\nNéant\nNéant\n").splitlines() == [
        "Loyer",
        "1 200",
        "1 200",
        "Néant",
        "Néant",
    ]


def test_a_repeated_answer_inside_pages_is_not_a_header() -> None:
    cleaned = clean_markdown(pages(*(f"Question {q}\nNon communiqué\nFin {q}" for q in "ABCD")))
    assert cleaned.count("Non communiqué") == 4


def test_a_running_title_is_kept_once() -> None:
    cleaned = clean_markdown(pages(*(f"Les phares\nTexte {q}" for q in "ABCD")))
    assert cleaned.count("Les phares") == 1
    assert on_page(cleaned, 1)[0] == "Les phares"
    assert all(on_page(cleaned, n) == [f"Texte {q}"] for n, q in ((2, "B"), (4, "D")))


def test_a_page_that_holds_nothing_else_keeps_its_line() -> None:
    cleaned = clean_markdown(pages("Néant\nTexte", "Néant", "Néant\nSuite", "Néant\nFin"))
    assert on_page(cleaned, 2) == ["Néant"]


@pytest.mark.parametrize("written", ["Page {}", "page {} / 4", "Page {} sur 4"])
def test_the_number_of_the_page_goes_and_a_fraction_stays(written: str) -> None:
    lines = [written.format(n) for n in range(1, 5)]
    cleaned = clean_markdown(
        pages(*(f"Texte {n}\n3 / 4\nSuite {n}\n{line}" for n, line in enumerate(lines, 1)))
    )
    assert [on_page(cleaned, n) for n in range(1, 5)] == [
        [f"Texte {n}", "3 / 4", f"Suite {n}"] for n in range(1, 5)
    ]


@pytest.mark.parametrize("written", ["{} sur 4", "{} / 4", "{}"])
def test_without_the_word_page_a_number_may_be_a_score(written: str) -> None:
    scores = [written.format(n) for n in range(1, 5)]
    cleaned = clean_markdown(pages(*(f"Résultat essai\n{score}" for score in scores)))
    assert [on_page(cleaned, n)[-1] for n in range(1, 5)] == scores


def test_a_printed_number_that_differs_from_the_page_stays() -> None:
    assert "1 / 2" in clean_markdown(pages("Taux\n1 / 2", "Texte", "Suite", "Fin"))
    # Le numéro imprimé qui diffère de la page du PDF est une référence, pas un double.
    shifted = clean_markdown(pages(*(f"Texte\nPage {n + 10}" for n in range(1, 5))))
    assert shifted.count("Page 1") == 4 + 4 - 3
