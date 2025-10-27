#!/usr/bin/env bash

set -euo pipefail

cmd="${FLOWISE_COMMAND:-start}"

# Start lightweight HTTP healthcheck server in background (non-fatal if it fails)
if command -v node >/dev/null 2>&1; then
  node /app/healthcheck/healthcheck.js &
  sleep 1 || true
fi

exec flowise "$cmd"


