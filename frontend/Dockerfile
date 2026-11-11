# ==============================================================================
# COFFER Custody Console - Frontend Dockerfile
# Multi-stage production build using pnpm, Vite, and Nginx Alpine
# ==============================================================================

# Stage 1: Build static assets
FROM node:20-alpine AS builder

WORKDIR /app

# Enable Corepack and pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace configs and package descriptors
COPY package.json pnpm-workspace.yaml* ./
COPY frontend/package.json ./frontend/

# Install dependencies
RUN pnpm install --filter coffer-frontend... --frozen-lockfile=false

# Copy frontend source
COPY frontend/ ./frontend/

# Build production bundle
RUN pnpm --filter coffer-frontend build

# ==============================================================================
# Stage 2: Serve with lightweight Nginx
# ==============================================================================
FROM nginx:alpine AS runner

# Copy custom Nginx configuration with reverse proxy for /api and /v1
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Copy compiled static assets from builder stage
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

