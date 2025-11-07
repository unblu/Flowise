#!/bin/bash

# Build API image using unified Dockerfile and shared common.sh
# 
# Usage: 
#   ./build-api.sh                           # Builds flowise:api
#   IMAGE_NAME=custom:tag ./build-api.sh     # Builds custom:tag

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

source "$SCRIPT_DIR/common.sh"

# Default image name
: "${IMAGE_NAME:=flowise:api}"

build_artifacts
build_image "$IMAGE_NAME" "start"
print_summary "$IMAGE_NAME"

