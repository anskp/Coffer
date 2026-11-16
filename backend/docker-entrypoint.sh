#!/bin/sh
set -e

echo "🚀 [COFFER Docker Entrypoint] Connecting to MySQL and synchronizing Prisma schema..."
RETRY_COUNT=0
MAX_RETRIES=30

until npx prisma db push --skip-generate; do
  RETRY_COUNT=$((RETRY_COUNT+1))
  if [ "$RETRY_COUNT" -ge "$MAX_RETRIES" ]; then
    echo "❌ [COFFER Docker Entrypoint] Timed out waiting for database connection."
    exit 1
  fi
  echo "⏳ Database is warming up ($RETRY_COUNT/$MAX_RETRIES)... retrying in 2s"
  sleep 2
done

echo "🌱 [COFFER Docker Entrypoint] Ensuring baseline institutional seed..."
node prisma/seed.js || true

echo "✨ [COFFER Docker Entrypoint] Starting COFFER backend service..."
exec "$@"
