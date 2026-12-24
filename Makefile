.PHONY: ci format lint types test secrets audit fix lock

# Tout ce que la CI exige, dans le même ordre.
ci: format lint types secrets test

format:
	black --check src tests

lint:
	ruff check src tests

types:
	mypy

# Le cœur : ce qui dépense, ce qui accepte un chiffre, ce qui efface.
CRITICAL = src/domains/*,src/storage/*,src/providers/*
test:
	pytest -q --cov --cov-report=term
	coverage report --include="$(CRITICAL)" --fail-under=90 --format=total

# sei.json ne contient que des empreintes de fichiers, qui changent à chaque mise à jour du socle.
secrets:
	git ls-files -z -- . ':!sei.json' | xargs -0 detect-secrets-hook --baseline .secrets.baseline

audit:
	pip-audit -r requirements.txt

fix:
	black src tests
	ruff check src tests --fix

# Fige aussi les bibliothèques indirectes, pour Python 3.11 et plus, sur Mac et Linux.
lock:
	uv pip compile requirements.in --universal --python-version 3.11 --no-header --upgrade -o requirements.txt
	uv pip compile requirements-dev.in --universal --python-version 3.11 --no-header --upgrade -o requirements-dev.txt
