# ==============================================================================
# COFFER Universal All-in-One Container Dockerfile
# Combines Frontend (React 18 + Vite SPA) and Backend (Node 20 + Prisma + Express)
# with Nginx Reverse Proxy into a single self-contained production container.
# ==============================================================================

# ------------------------------------------------------------------------------
# STAGE 1: Build Frontend Assets
# ------------------------------------------------------------------------------
FROM node:20-alpine AS frontend-builder

WORKDIR /app

# Enable Corepack and pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace configs and descriptors
COPY package.json pnpm-workspace.yaml* ./
COPY frontend/package.json ./frontend/

# Install frontend dependencies
RUN pnpm install --filter coffer-frontend... --frozen-lockfile=false

# Copy frontend source code and static assets
COPY frontend/ ./frontend/
COPY openapi.json ./frontend/public/openapi.json

# Build optimized production bundle
RUN pnpm --filter coffer-frontend build

# ------------------------------------------------------------------------------
# STAGE 2: Build Backend & Generate Prisma Client
# ------------------------------------------------------------------------------
FROM node:20-slim AS backend-builder

WORKDIR /app

RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-workspace.yaml* ./
COPY backend/package.json ./backend/
COPY backend/prisma ./backend/prisma/

RUN pnpm install --filter coffer-backend... --frozen-lockfile=false
RUN pnpm --filter coffer-backend prisma:generate

COPY backend/src ./backend/src/
COPY backend/scripts ./backend/scripts/

# ------------------------------------------------------------------------------
# STAGE 3: Universal Production Runtime (Node.js 20 + Nginx + Prisma)
# ------------------------------------------------------------------------------
FROM node:20-slim AS runner

WORKDIR /app/backend

# Install runtime dependencies: Nginx, OpenSSL, curl, procps
RUN apt-get update -y && \
    apt-get install -y --no-install-recommends \
    nginx \
    openssl \
    ca-certificates \
    curl \
    procps \
    bash && \
    rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3000

# Copy compiled backend runtime
COPY --from=backend-builder /app/node_modules /app/node_modules
COPY --from=backend-builder /app/backend/node_modules ./node_modules
COPY --from=backend-builder /app/backend/prisma ./prisma
COPY --from=backend-builder /app/backend/src ./src
COPY --from=backend-builder /app/backend/scripts ./scripts
COPY --from=backend-builder /app/backend/package.json ./package.json

# Copy compiled frontend assets to Nginx webroot
COPY --from=frontend-builder /app/frontend/dist /usr/share/nginx/html

# Copy Nginx universal configuration
COPY nginx.universal.conf /etc/nginx/sites-available/default
RUN ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default

# Copy universal entrypoint script
COPY docker-entrypoint.universal.sh /app/entrypoint.sh
RUN sed -i 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh

# Expose Web Console (80, 5173) and Core API (3000)
EXPOSE 80 5173 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -sf http://localhost:80/health || curl -sf http://localhost:3000/health || exit 1

ENTRYPOINT ["/app/entrypoint.sh"]

