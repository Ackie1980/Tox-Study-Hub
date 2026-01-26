# =============================================================================
# MCP Caching Proxy Dockerfile
# =============================================================================
# A lightweight proxy that caches and deduplicates MCP requests
# to reduce resource usage when multiple MCPs are queried
# =============================================================================

FROM node:20-alpine

WORKDIR /app

# Install dependencies
RUN apk add --no-cache \
    python3 \
    py3-pip \
    build-base \
    postgresql-client

# Copy package files
COPY package*.json ./

# Install Node dependencies
RUN npm ci --only=production

# Copy source code
COPY src/ ./src/
COPY tsconfig.json ./

# Build TypeScript
RUN npm run build

# Create non-root user
RUN addgroup -g 1001 -S mcpproxy && \
    adduser -S mcpproxy -u 1001 -G mcpproxy

USER mcpproxy

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

EXPOSE 8080

CMD ["node", "dist/index.js"]
