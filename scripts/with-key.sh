#!/usr/bin/env bash
# Runs a command with the model key loaded from OUTSIDE the repository.
# The key file is never copied into this folder. Create it with:
#   ant auth login   # or put ANTHROPIC_API_KEY=... in ~/.config/agora-sprint/anthropic.env
set -euo pipefail
KEYFILE="${CAVANG_KEYFILE:-$HOME/.config/agora-sprint/anthropic.env}"
if [ -f "$KEYFILE" ]; then set -a; . "$KEYFILE"; set +a; fi
exec "$@"
