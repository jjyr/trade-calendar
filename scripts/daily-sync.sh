#!/usr/bin/env bash
set -euo pipefail

# Generic daily standard-data sync script.
# - Silent on success (commits and pushes only when src/data/ changes).
# - On failure, optionally invokes $ON_FAILURE_CMD with:
#     $1 = short failure title
#     $2 = path to log file

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_FILE="$(mktemp -t trade-calendar-sync.XXXXXX.log)"
TODAY="$(TZ=Asia/Shanghai date +%Y-%m-%d)"
CURRENT_STEP="init"

cleanup() {
  rm -f "$LOG_FILE"
}

on_error() {
  local exit_code=$?
  local title="[MacroPulse] ${TODAY} standard sync failed (${CURRENT_STEP})"
  if [[ -n "${ON_FAILURE_CMD:-}" ]]; then
    "$ON_FAILURE_CMD" "$title" "$LOG_FILE" || true
  else
    echo "$title" >&2
    tail -n 40 "$LOG_FILE" >&2 || true
  fi
  cleanup
  exit "$exit_code"
}

trap on_error ERR

cd "$ROOT_DIR"

CURRENT_STEP="git pull"
git pull --rebase --autostash origin main >>"$LOG_FILE" 2>&1

CURRENT_STEP="sync:standard"
npm run sync:standard >>"$LOG_FILE" 2>&1

CURRENT_STEP="build"
npm run build >>"$LOG_FILE" 2>&1

if ! git diff --quiet src/data/ public/calendar.ics; then
  CURRENT_STEP="git commit & push"
  git add src/data/ public/calendar.ics
  git commit -m "chore(data): daily sync ${TODAY}" >>"$LOG_FILE" 2>&1
  git push origin main >>"$LOG_FILE" 2>&1
fi

cleanup
