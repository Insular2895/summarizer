# Agent Instructions

Before changing code in this repository, read [AI_MAINTENANCE.md](AI_MAINTENANCE.md).

Important defaults:

- Keep user files private: never commit `.env`, `cookies.txt`, PDFs, outputs, cache files or local playlists.
- Keep the public UX simple: prefer `./runpdf`, `./runyoutube` and `./runhelp` in docs.
- Preserve the local pipeline design: `input/` for sources, `cache/` for temporary files, `output/` for final Markdown, `prompts/` for prompts.
- For YouTube playlists, process video by video and never delete global outputs.
- For PDFs, keep multiple extraction fallbacks and do not send empty or poor extraction results to Gemini.
- Respect the domain boundaries in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The shared rules live in the private [Software Engineering Intelligence](https://github.com/Insular2895/software-engineering-intelligence) repository; never copy them here, this repository is public.
- Every AI request goes through `CallMeter`. Never guess a price, never raise a limit to make a run pass.
- Never mix a file move and a behaviour change in one commit. An accepted change of `tests/characterization/reference.json` is explained in the commit.
- Before handing work over, run `make ci`. It covers what follows.
- Run formatting, linting, tests and a secret scan before committing.
