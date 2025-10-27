#!/bin/bash

# Build API image using unified Dockerfile and shared common.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

source "$SCRIPT_DIR/common.sh"

build_artifacts
build_image "flowise:api" "start"
docker tag flowise:api flowise:latest
print_summary "flowise:api" "flowise:latest"

