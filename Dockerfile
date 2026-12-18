# syntax=docker/dockerfile:1.7

# Dependencies including devDependencies, shared by the build and test stages.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS builder
WORKDIR /app
COPY tsconfig.json ./
COPY src/ ./src/
RUN npx tsc

# Built with `--target test`. Kept in this file so the tests always run against
# the same dependency tree as the release image. The integration tests start
# their own fake Bitbucket on loopback, so the container needs no network.
FROM builder AS test
WORKDIR /app
COPY scripts/ ./scripts/
COPY test/ ./test/
# No path argument: the runner discovers *.test.js itself.
CMD ["node", "--test"]

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=builder /app/dist ./dist

LABEL org.opencontainers.image.title="mcp-bitbucket-read-only" \
      org.opencontainers.image.description="Read-only MCP server for Bitbucket Cloud: PRs, code, pipelines, deployments and code search" \
      org.opencontainers.image.source="https://github.com/shibbirweb/mcp-bitbucket-read-only" \
      org.opencontainers.image.licenses="MIT"

# How the MCP registry proves this image is ours: it reads this annotation off
# the published image and requires it to equal the name in server.json.
LABEL io.modelcontextprotocol.server.name="io.github.shibbirweb/mcp-bitbucket-read-only"

# Runs as the image's unprivileged user: the server needs no filesystem access.
USER node
CMD ["node", "dist/index.js"]
