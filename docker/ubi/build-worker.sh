#!/bin/bash

# Build worker image using unified Dockerfile and shared common.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

source "$SCRIPT_DIR/common.sh"

build_artifacts
build_image "flowise-worker" "worker"
print_summary "flowise-worker"

