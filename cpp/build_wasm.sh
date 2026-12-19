#!/usr/bin/env bash
# Build script for compiling cpp/game_wasm.cpp to WebAssembly (macOS / Linux / WSL)
# Usage: ./cpp/build_wasm.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SRC_FILE="$SCRIPT_DIR/game_wasm.cpp"
OUT_DIR="$REPO_ROOT/wasm"
OUT_FILE="$OUT_DIR/guessing_game.js"

mkdir -p "$OUT_DIR"

if ! command -v em++ >/dev/null 2>&1; then
  if [ -f "$HOME/emsdk/emsdk_env.sh" ]; then
    # shellcheck disable=SC1091
    source "$HOME/emsdk/emsdk_env.sh"
  else
    echo "Error: em++ not found in PATH or ~/emsdk/emsdk_env.sh" >&2
    exit 1
  fi
fi

echo "Compiling $SRC_FILE -> $OUT_FILE ..."

em++ "$SRC_FILE" \
  -O2 \
  -std=c++17 \
  -sMODULARIZE=1 \
  -sEXPORT_NAME=createGuessingGameModule \
  -sENVIRONMENT=web \
  -sEXPORTED_FUNCTIONS='["_startGame","_restartGame","_submitGuess","_getAttempts","_getSecretNumber","_isGameWon","_getLastStatus","_getLastGuess","_getMinRange","_getMaxRange","_getLastMessage"]' \
  -sEXPORTED_RUNTIME_METHODS='["ccall","cwrap","UTF8ToString"]' \
  -o "$OUT_FILE"

echo "Build complete!"
ls -lh "$OUT_DIR"
