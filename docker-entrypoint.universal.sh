#!/bin/bash
set -e

echo "======================================================================"
echo "          COFFER INSTITUTIONAL DIGITAL ASSET CUSTODY ENGINE           "
echo "                     Universal All-in-One Container                   "
echo "======================================================================"

# 1. Database readiness check & schema sync
echo "🚀 [1/4] Connecting to MySQL database at: ${DATABASE_URL:-mysql://coffer_user:coffer_secret_pass@127.0.0.1:3308/coffer_db}..."
RETRY_COUNT=0
MAX_RETRIES=30

until npx prisma db push --skip-generate; do
  RETRY_COUNT=$((RETRY_COUNT+1))
  if [ "$RETRY_COUNT" -ge "$MAX_RETRIES" ]; then
    echo "❌ [FATAL] Timed out waiting for database connection after ${MAX_RETRIES} attempts."
    exit 1
  fi
  echo "⏳ Database is warming up ($RETRY_COUNT/$MAX_RETRIES)... retrying in 2s"
  sleep 2
done

# 2. Baseline seed
echo "🌱 [2/4] Ensuring baseline institutional seed data..."
node prisma/seed.js || true

# 3. Start Backend Node API in background
echo "✨ [3/4] Starting COFFER backend service on port 3000..."
node src/index.js &
BACKEND_PID=$!

# Wait for backend to report healthy
echo "⏳ Waiting for backend API /health to become active..."
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:3000/health >/dev/null 2>&1; then
    echo "✅ Backend API is ONLINE and HEALTHY (PID: $BACKEND_PID)!"
    break
  fi
  sleep 1
done

# 4. Graceful termination handle
cleanup() {
  echo "🛑 Received shutdown signal. Terminating COFFER services..."
  kill -TERM "$BACKEND_PID" 2>/dev/null || true
  nginx -s quit 2>/dev/null || true
  wait "$BACKEND_PID" 2>/dev/null || true
  echo "👋 COFFER successfully shut down."
  exit 0
}

trap cleanup SIGTERM SIGINT

# 5. Start Nginx reverse proxy
echo "🌐 [4/4] Starting Nginx reverse proxy on ports 80 & 5173..."
nginx -g "daemon off;" &
NGINX_PID=$!

echo "======================================================================"
echo "  COFFER Platform LIVE: Web Console (80/5173) | Core API (3000)      "
echo "======================================================================"

# Wait on either process
wait -n "$BACKEND_PID" "$NGINX_PID"
