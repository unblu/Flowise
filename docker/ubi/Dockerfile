FROM registry.access.redhat.com/ubi9/nodejs-20:latest

USER root
RUN useradd --home-dir /usr/local --no-create-home -u 2036 flowise

# Install runtime dependencies
RUN dnf install -y --setopt=install_weak_deps=False \
    cairo \
    pango \
    && dnf clean all

# Copy prebuilt Flowise artifacts staged by docker/ubi build scripts
COPY .artifacts/flowise/app /usr/local/lib/node_modules/flowise

# Setup executable (ensure target exists and is executable)
RUN test -f /usr/local/lib/node_modules/flowise/bin/run && \
    chmod +x /usr/local/lib/node_modules/flowise/bin/run && \
    ln -sf /usr/local/lib/node_modules/flowise/bin/run /usr/local/bin/flowise && \
    chmod +x /usr/local/bin/flowise

# Fix permissions for flowise user to write logs and temporary files
RUN mkdir -p /usr/local/lib/node_modules/flowise/logs && \
    chown -R flowise:flowise /usr/local/lib/node_modules/flowise && \
    chmod -R u+w /usr/local/lib/node_modules/flowise

# Select command at build- or run-time: "start" (API) or "worker"
ARG FLOWISE_COMMAND=start
ENV FLOWISE_COMMAND=${FLOWISE_COMMAND}

# Healthcheck service (reuse worker healthcheck)
ENV WORKER_PORT=5566
WORKDIR /app/healthcheck
COPY .artifacts/flowise/healthcheck/package.json .
RUN npm install --omit=dev
COPY .artifacts/flowise/healthcheck/healthcheck.js .
EXPOSE ${WORKER_PORT}

# Lightweight entrypoint to dispatch to the selected Flowise command
COPY flowise-entrypoint.sh /usr/local/bin/flowise-entrypoint
RUN chmod +rx /usr/local/bin/flowise-entrypoint

# Fix permissions for healthcheck directory
RUN chown -R flowise:flowise /app/healthcheck && \
    chmod -R u+r /app/healthcheck

# Create and fix permissions for flowise user directories
RUN mkdir -p /usr/local/.flowise && \
    chown flowise:flowise /usr/local/.flowise && \
    chmod u+rw /usr/local/.flowise

# Set HOME environment variable for flowise
ENV HOME=/usr/local

USER flowise

ENTRYPOINT ["/usr/local/bin/flowise-entrypoint"]


