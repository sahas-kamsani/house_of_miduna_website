#!/usr/bin/env bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
export PATH="/opt/homebrew/bin:$PATH"

echo "Starting House of Midhuna Flask API on http://127.0.0.1:5001 ..."
(cd "$ROOT_DIR/backend" && .venv/bin/python run.py) &
BACKEND_PID=$!

trap "kill $BACKEND_PID 2>/dev/null || true" EXIT

echo "Starting House of Midhuna Next.js Storefront on http://localhost:3000 ..."
cd "$ROOT_DIR/frontend"
npm run dev
