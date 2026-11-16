# ==============================================================================
# COFFER Custody Infrastructure - Backend Dockerfile
# Multi-stage production build using pnpm and Node 20 (Debian Slim for OpenSSL/Prisma)
# ==============================================================================

# Stage 1: Build & Dependencies
FROM node:20-slim AS builder

WORKDIR /app

# Install OpenSSL (required by Prisma)
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Enable Corepack and pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace configs and package descriptors
COPY package.json pnpm-workspace.yaml* ./
COPY backend/package.json ./backend/
COPY backend/prisma ./backend/prisma/

# Install dependencies
RUN pnpm install --filter coffer-backend... --frozen-lockfile=false

# Generate Prisma Client
RUN pnpm --filter coffer-backend prisma:generate

# Copy backend source code
COPY backend/src ./backend/src/

# ==============================================================================
# Stage 2: Production Runtime
# ==============================================================================
FROM node:20-slim AS runner

WORKDIR /app/backend

RUN apt-get update -y && apt-get install -y openssl ca-certificates curl && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3000

# Copy node_modules and Prisma generated client
COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/prisma ./prisma
COPY --from=builder /app/backend/src ./src
COPY --from=builder /app/backend/package.json ./package.json
COPY backend/docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/index.js"]

