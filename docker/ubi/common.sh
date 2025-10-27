#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
ARTIFACT_ROOT="$SCRIPT_DIR/.artifacts"
ARTIFACT_DIR="$ARTIFACT_ROOT/flowise"
DEPLOY_SUBDIR="app"

build_artifacts() {
  echo "==> Preparing artifact directory at: $ARTIFACT_DIR"
  rm -rf "$ARTIFACT_DIR"
  mkdir -p "$ARTIFACT_DIR"

  echo "==> Building Flowise dist and staging runtime artifacts inside a clean builder container"
  docker run --rm --user 0:0 \
    -v "$PROJECT_ROOT":/workspace \
    -v "$ARTIFACT_DIR":/output/flowise \
    -w /workspace \
    registry.access.redhat.com/ubi9/nodejs-20:latest \
    bash -lc "\
      set -euo pipefail && \
      echo 'Installing build dependencies...' && \
      dnf install -y --setopt=install_weak_deps=False python3 make cmake gcc-c++ cairo pango git >/dev/null && \
      dnf clean all >/dev/null && \
      echo 'Installing pnpm...' && \
      npm install -g pnpm@9.12.3 >/dev/null && \
      export PUPPETEER_SKIP_DOWNLOAD=true NODE_OPTIONS=--max-old-space-size=8192 && \
      echo 'Installing workspace dependencies (pnpm install)...' && \
      pnpm install --frozen-lockfile && \
      echo 'Building components package (pnpm -C packages/components build)...' && \
      pnpm -C packages/components build && \
      echo 'Building UI package (pnpm -C packages/ui build)...' && \
      pnpm -C packages/ui build || true && \
      echo 'Building server package (pnpm -C packages/server build)...' && \
      pnpm -C packages/server build && \
      echo 'Building entire workspace (best-effort)...' && \
      pnpm build || true && \
      test -d packages/server/dist || { echo 'ERROR: packages/server/dist not found after build'; exit 1; } && \
      echo 'Deploying server package (pnpm --filter ./packages/server deploy --prod /output/flowise/$DEPLOY_SUBDIR)...' && \
      mkdir -p /output/flowise/$DEPLOY_SUBDIR && \
      rm -rf /output/flowise/$DEPLOY_SUBDIR/* /output/flowise/$DEPLOY_SUBDIR/.[!.]* /output/flowise/$DEPLOY_SUBDIR/..?* 2>/dev/null || true && \
      pnpm --filter ./packages/server deploy --prod /output/flowise/$DEPLOY_SUBDIR && \
      echo 'Removing optional native modules not needed in runtime...' && \
      rm -rf /output/flowise/$DEPLOY_SUBDIR/node_modules/sqlite3 /output/flowise/$DEPLOY_SUBDIR/node_modules/faiss-node 2>/dev/null || true && \
      echo 'Ensuring CLI run script is executable...' && \
      chmod +x /output/flowise/$DEPLOY_SUBDIR/node_modules/flowise/bin/run 2>/dev/null || true \
    "

  # Stage shared healthcheck assets for Dockerfile COPY steps
  build_healthcheck
}

build_healthcheck() {
  echo "==> Staging healthcheck files from worker into artifacts"
  mkdir -p "$ARTIFACT_DIR/healthcheck"
  cp "$PROJECT_ROOT/docker/worker/healthcheck/package.json" "$ARTIFACT_DIR/healthcheck/"
  cp "$PROJECT_ROOT/docker/worker/healthcheck/healthcheck.js" "$ARTIFACT_DIR/healthcheck/"
}

build_image() {
  local image_tag="$1"
  local flowise_command="$2" # start or worker
  echo "==> Building Docker image ($image_tag) with FLOWISE_COMMAND=$flowise_command"
  cd "$PROJECT_ROOT"
  docker build \
    -f "$SCRIPT_DIR/Dockerfile" \
    --build-arg FLOWISE_COMMAND="$flowise_command" \
    -t "$image_tag" \
    "$SCRIPT_DIR"
}

print_summary() {
  local tags=("$@")
  echo "\nBuild completed successfully!"
  echo "- Artifacts: $ARTIFACT_DIR"
  echo "- Image tags: ${tags[*]}"
}


