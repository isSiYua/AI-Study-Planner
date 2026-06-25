#!/bin/zsh

set -u

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${AI_STUDY_PLANNER_PORT:-3000}"
CONDA_ENV="${AI_STUDY_PLANNER_CONDA_ENV:-mineru}"
URL="http://127.0.0.1:$PORT"

cd "$APP_DIR" || exit 1

echo "AI Study Planner"
echo "Project: $APP_DIR"
echo

if command -v lsof >/dev/null 2>&1 && lsof -i ":$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Server already seems to be running on $URL"
  if command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  fi
  exit 0
fi

CONDA_BASE="${CONDA_BASE:-}"
if [ -z "$CONDA_BASE" ] && [ -n "${CONDA_EXE:-}" ]; then
  CONDA_BASE="${CONDA_EXE%/bin/conda}"
fi
if [ -z "$CONDA_BASE" ] && [ -d "$HOME/anaconda3" ]; then
  CONDA_BASE="$HOME/anaconda3"
fi
if [ -z "$CONDA_BASE" ] && [ -d "$HOME/miniconda3" ]; then
  CONDA_BASE="$HOME/miniconda3"
fi

if [ -n "$CONDA_BASE" ] && [ -f "$CONDA_BASE/etc/profile.d/conda.sh" ]; then
  source "$CONDA_BASE/etc/profile.d/conda.sh"
  if conda activate "$CONDA_ENV" >/dev/null 2>&1; then
    echo "Activated conda env: $CONDA_ENV"
  elif conda activate minera >/dev/null 2>&1; then
    echo "Activated conda env: minera"
  else
    echo "Could not activate conda env '$CONDA_ENV'. Continuing with current shell."
  fi
else
  echo "conda init script was not found. Continuing without conda."
fi

export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

CODEX_RUNTIME="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies"
if [ -d "$CODEX_RUNTIME" ]; then
  export PATH="$CODEX_RUNTIME/bin:$CODEX_RUNTIME/node/bin:$PATH"
fi

open_when_ready() {
  echo "Waiting for server to become available..."
  for _ in {1..90}; do
    if [ -n "${SERVER_PID:-}" ] && ! kill -0 "$SERVER_PID" >/dev/null 2>&1; then
      echo "Dev server exited before it became ready."
      return 1
    fi
    if command -v curl >/dev/null 2>&1 && curl -fsS "$URL" >/dev/null 2>&1; then
      echo "Server is ready: $URL"
      if command -v open >/dev/null 2>&1; then
        open "$URL" >/dev/null 2>&1 || true
      fi
      return 0
    fi
    sleep 1
  done

  echo "Server did not become ready yet. Keep this window open and try refreshing $URL."
}

if command -v pnpm >/dev/null 2>&1; then
  if [ ! -d node_modules ]; then
    echo "Installing dependencies with pnpm..."
    pnpm install || exit 1
  fi
  echo "Starting dev server with pnpm..."
  if [ -x "./node_modules/.bin/next" ]; then
    ./node_modules/.bin/next dev -H 127.0.0.1 -p "$PORT" &
  else
    pnpm exec next dev -H 127.0.0.1 -p "$PORT" &
  fi
  SERVER_PID=$!
  open_when_ready || exit 1
  wait "$SERVER_PID"
elif command -v npm >/dev/null 2>&1; then
  if [ ! -d node_modules ]; then
    echo "Installing dependencies with npm..."
    npm install || exit 1
  fi
  echo "Starting dev server with npm..."
  if [ -x "./node_modules/.bin/next" ]; then
    ./node_modules/.bin/next dev -H 127.0.0.1 -p "$PORT" &
  else
    npx next dev -H 127.0.0.1 -p "$PORT" &
  fi
  SERVER_PID=$!
  open_when_ready || exit 1
  wait "$SERVER_PID"
else
  echo "Could not find pnpm or npm."
  echo "Open iTerm2, activate your conda env, then install Node/pnpm or run from the shell where pnpm works."
  echo
  echo "Press any key to close..."
  read -k 1
  exit 1
fi
