#!/bin/bash

# Build worker image using unified Dockerfile and shared common.sh
#
# Usage:
#   ./build-worker.sh                        # Builds flowise-worker
#   IMAGE_NAME=custom:tag ./build-worker.sh  # Builds custom:tag

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

source "$SCRIPT_DIR/common.sh"

# Default image name
: "${IMAGE_NAME:=flowise-worker}"

build_artifacts
build_image "$IMAGE_NAME" "worker"
print_summary "$IMAGE_NAME"

