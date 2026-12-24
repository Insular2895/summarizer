#!/usr/bin/env bash
set -euo pipefail

select_system_python() {
  if command -v python3.11 >/dev/null 2>&1; then
    printf '%s\n' "python3.11"
    return
  fi

  if command -v python3 >/dev/null 2>&1; then
    if python3 - <<'PY' >/dev/null 2>&1
import sys
raise SystemExit(0 if sys.version_info >= (3, 11) else 1)
PY
    then
      printf '%s\n' "python3"
      return
    fi
  fi

  echo "Python 3.11 or newer is required." >&2
  echo "Install Python 3.11+, then run the command again." >&2
  exit 1
}

install_base_dependencies() {
  echo "[setup] Installing base dependencies from requirements.txt"
  "$PYTHON_BIN" -m pip install --upgrade pip
  "$PYTHON_BIN" -m pip install -r "$ROOT_DIR/requirements.txt"
  touch "$ROOT_DIR/.venv/.summarizer-runtime-ready"
}

ensure_runtime() {
  if [[ -x "$ROOT_DIR/.venv/bin/python" ]]; then
    PYTHON_BIN="$ROOT_DIR/.venv/bin/python"
    if [[ ! -f "$ROOT_DIR/.venv/.summarizer-runtime-ready" ]]; then
      install_base_dependencies
    fi
    return
  fi

  local system_python
  system_python="$(select_system_python)"

  echo "[setup] Creating local Python environment: .venv"
  "$system_python" -m venv "$ROOT_DIR/.venv"

  PYTHON_BIN="$ROOT_DIR/.venv/bin/python"
  install_base_dependencies
}

ensure_env_file() {
  if [[ ! -f "$ROOT_DIR/.env" ]]; then
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
    echo "[setup] Created .env from .env.example"
    echo
    echo "Fill one AI provider key in .env, then run this command again."
    echo "  GEMINI_API_KEY=..."
    echo "  OPENAI_API_KEY=..."
    echo "  ANTHROPIC_API_KEY=..."
    exit 1
  fi

  local provider
  provider="$(sed -n 's/^LLM_PROVIDER=[[:space:]]*//p' "$ROOT_DIR/.env" | head -n 1 | tr '[:upper:]' '[:lower:]')"
  if [[ "$provider" == "ollama" || "$provider" == "lm_studio" || "$provider" == "vllm" ]]; then
    return 0
  fi

  if ! grep -Eq '^(GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|MISTRAL_API_KEY|OPENROUTER_API_KEY|LLM_API_KEY)=[^[:space:]]+' "$ROOT_DIR/.env"; then
    echo "No AI provider key is configured in .env."
    echo "Fill one key, or choose a local provider such as Ollama with LLM_PROVIDER=ollama."
    exit 1
  fi
}

print_runtime_status() {
  if [[ -x "$ROOT_DIR/.venv/bin/python" ]]; then
    if [[ -f "$ROOT_DIR/.venv/.summarizer-runtime-ready" ]]; then
      echo "  Runtime: .venv is ready"
    else
      echo "  Runtime: .venv exists; dependencies will be checked on first run"
    fi
  else
    echo "  Runtime: .venv will be created automatically on first run"
  fi

  if [[ -f "$ROOT_DIR/.env" ]]; then
    local configured_provider
    configured_provider="$(sed -n 's/^LLM_PROVIDER=[[:space:]]*//p' "$ROOT_DIR/.env" | head -n 1 | tr '[:upper:]' '[:lower:]')"
    if [[ "$configured_provider" == "ollama" || "$configured_provider" == "lm_studio" || "$configured_provider" == "vllm" ]] \
      || grep -Eq '^(GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|MISTRAL_API_KEY|OPENROUTER_API_KEY|LLM_API_KEY)=[^[:space:]]+' "$ROOT_DIR/.env"; then
      echo "  AI provider: .env has a configured provider"
    else
      echo "  AI provider: .env needs one provider key"
    fi
  else
    echo "  AI provider: .env will be created automatically on first run"
  fi
}

activate_pdf_engine_bins() {
  if [[ -d "$ROOT_DIR/.engine-bin" ]]; then
    export PATH="$ROOT_DIR/.engine-bin:$PATH"
  fi
}

print_pdf_engine_status() {
  activate_pdf_engine_bins

  echo "  OCRmyPDF: $(engine_status ocrmypdf)"
  echo "  MinerU:   $(engine_status mineru)"
  echo "  Marker:   $(engine_status marker_single)"
  echo "  OCR tools:"
  echo "    tesseract:   $(engine_status tesseract)"
  echo "    ghostscript: $(ghostscript_status)"
  echo "    qpdf:        $(engine_status qpdf)"
}

engine_status() {
  local command_name="$1"
  if command -v "$command_name" >/dev/null 2>&1; then
    printf 'available at %s\n' "$(command -v "$command_name")"
  else
    printf 'not installed\n'
  fi
}

ghostscript_status() {
  if command -v gs >/dev/null 2>&1; then
    printf 'available at %s\n' "$(command -v gs)"
  elif command -v gswin64c >/dev/null 2>&1; then
    printf 'available at %s\n' "$(command -v gswin64c)"
  else
    printf 'not installed\n'
  fi
}

install_pdf_engines() {
  local download_mineru_models="${1:-false}"
  mkdir -p "$ROOT_DIR/.engine-bin"

  echo "[setup] Installing optional PDF engines in isolated local environments."
  echo "[setup] This can take a while. Engines are kept outside the base .venv."

  install_pdf_system_ocr_deps

  install_python_engine "OCRmyPDF" ".venv-ocrmypdf" "requirements-pdf-ocrmypdf.txt" \
    "ocrmypdf" "python-module:ocrmypdf" || true

  install_python_engine "MinerU" ".venv-mineru" "requirements-pdf-mineru.txt" \
    "mineru" "script:mineru" || true

  if [[ "$download_mineru_models" == "true" ]] && [[ -x "$ROOT_DIR/.venv-mineru/bin/mineru-models-download" ]]; then
    echo "[setup] Downloading MinerU models."
    "$ROOT_DIR/.venv-mineru/bin/mineru-models-download" --source modelscope --model_type pipeline || true
  fi

  install_python_engine "Marker" ".venv-marker" "requirements-pdf-marker.txt" \
    "marker_single" "script:marker_single" || true

  echo
  echo "PDF engine status:"
  print_pdf_engine_status
  echo
  echo "Important macOS: OCRmyPDF may need tesseract, ghostscript and qpdf."
  echo "Install them with: brew install ocrmypdf"
}

install_pdf_system_ocr_deps() {
  if command -v brew >/dev/null 2>&1; then
    local missing_system_tools="false"
    for command_name in tesseract qpdf; do
      if ! command -v "$command_name" >/dev/null 2>&1; then
        missing_system_tools="true"
      fi
    done
    if ! ghostscript_status | grep -q "available"; then
      missing_system_tools="true"
    fi
    if [[ "$missing_system_tools" == "true" ]]; then
      echo "[setup] Installation système : ocrmypdf, Tesseract, Ghostscript et qpdf."
      brew install ocrmypdf
    fi
  else
    echo "[setup] Homebrew absent : outils OCR système non installés."
    echo "[setup] Sur macOS, installe Homebrew puis relance : brew install ocrmypdf"
  fi
}

offer_pdf_engine_install() {
  local pdf_path="$1"
  [[ -t 0 && -t 1 ]] || return 0
  [[ -f "$pdf_path" ]] || return 0

  local plan preferred complexity scanned ocr mineru marker
  plan="$("$PYTHON_BIN" - "$pdf_path" <<'PY'
from pathlib import Path
import sys
from src.adapters.pdf.engines_adapter import build_pdf_engine_plan

path = Path(sys.argv[1])
result = build_pdf_engine_plan(path)
available = result.available_engines
print("|".join([
    result.preferred_engine,
    result.complexity.complexity,
    str(result.complexity.scanned_likely).lower(),
    str(available.get("ocrmypdf", False)).lower(),
    str(available.get("mineru", False)).lower(),
    str(available.get("marker", False)).lower(),
]))
PY
)" || return 0
  IFS='|' read -r preferred complexity scanned ocr mineru marker <<< "$plan"

  local needs_pack="false"
  if [[ "$scanned" == "true" && "$ocr" != "true" ]]; then
    needs_pack="true"
  elif [[ "$complexity" == "high" && "$preferred" == "text" ]]; then
    needs_pack="true"
  fi

  [[ "$needs_pack" == "true" ]] || return 0

  echo
  echo "Le PDF semble ${complexity} et le moteur recommandé n'est pas disponible."
  echo "Pour poursuivre l'expérience complète, le pack recommandé doit être installé."
  echo
  echo "Que veux-tu faire ?"
  echo "  1) Installer OCRmyPDF + MinerU + Marker (téléchargement local)"
  echo "  2) Annuler"
  echo
  printf "Choix [1/2] : "
  local choice
  read -r choice
  case "$choice" in
    1)
      install_pdf_engines false
      ;;
    *)
      echo "Traitement annulé."
      exit 0
      ;;
  esac
}

install_python_engine() {
  local display_name="$1"
  local venv_name="$2"
  local requirements_file="$3"
  local wrapper_name="$4"
  local wrapper_target="$5"
  local venv_path="$ROOT_DIR/$venv_name"

  if [[ ! -f "$ROOT_DIR/$requirements_file" ]]; then
    echo "[setup] Skip $display_name: missing $requirements_file"
    return 1
  fi

  local system_python
  system_python="$(select_system_python)"

  if [[ ! -x "$venv_path/bin/python" ]]; then
    echo "[setup] Creating $display_name environment: $venv_name"
    "$system_python" -m venv "$venv_path"
  fi

  echo "[setup] Installing $display_name from $requirements_file"
  "$venv_path/bin/python" -m pip install --upgrade pip
  "$venv_path/bin/python" -m pip install -r "$ROOT_DIR/$requirements_file"

  write_engine_wrapper "$wrapper_name" "$venv_path" "$wrapper_target"
}

write_engine_wrapper() {
  local wrapper_name="$1"
  local venv_path="$2"
  local wrapper_target="$3"
  local wrapper_path="$ROOT_DIR/.engine-bin/$wrapper_name"

  case "$wrapper_target" in
    python-module:*)
      local module_name="${wrapper_target#python-module:}"
      cat >"$wrapper_path" <<EOF
#!/usr/bin/env bash
exec "$venv_path/bin/python" -m "$module_name" "\$@"
EOF
      ;;
    script:*)
      local script_name="${wrapper_target#script:}"
      cat >"$wrapper_path" <<EOF
#!/usr/bin/env bash
exec "$venv_path/bin/$script_name" "\$@"
EOF
      ;;
    *)
      echo "Unknown wrapper target: $wrapper_target" >&2
      return 1
      ;;
  esac

  chmod +x "$wrapper_path"
}
