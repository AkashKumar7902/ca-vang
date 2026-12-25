#!/usr/bin/env bash
# Runs a command with the model key in its environment, for that command only:
#   scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-live
# The key is read from .env.local at the top of the repository, which git ignores,
# or from the file named in CAVANG_KEYFILE when that is set. Neither is ever printed.
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "Usage: scripts/with-key.sh <command>" >&2
  exit 2
fi

LOCAL="$(cd "$(dirname "$0")/.." && pwd)/.env.local"
KEYFILE="${CAVANG_KEYFILE:-$LOCAL}"
if [ -f "$KEYFILE" ]; then
  set -a
  . "$KEYFILE"
  set +a
elif [ -n "${CAVANG_KEYFILE:-}" ]; then
  echo "CAVANG_KEYFILE names a file that does not exist: $CAVANG_KEYFILE" >&2
  exit 1
fi

if [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  echo "No model key. Put the line ANTHROPIC_API_KEY=... in .env.local at the top of the repository" >&2
  echo "(or set CAVANG_KEYFILE to a file that holds that line), then run this again." >&2
  exit 1
fi
exec "$@"
