#!/usr/bin/env bash
set -euo pipefail

# House of Midhuna — One-Command Hostinger VPS Setup (Ubuntu 22.04 / 24.04)
# Usage: bash deploy/hostinger-setup.sh

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_DIR"

echo "==> [1/5] Checking Docker & Docker Compose..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi

echo "==> [2/5] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443)..."
if command -v ufw >/dev/null 2>&1; then
  ufw allow OpenSSH || true
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
  ufw allow 443/udp || true
  ufw --force enable || true
fi

echo "==> [3/5] Preparing .env.production..."
if [ ! -f .env.production ]; then
  cp .env.production.example .env.production
  SECRET_VAL="$(openssl rand -hex 32)"
  JWT_VAL="$(openssl rand -hex 32)"
  DB_PASS="$(openssl rand -hex 18)"
  sed -i "s|SECRET_KEY=CHANGE_ME_RUN_OPENSSL_RAND_HEX_32|SECRET_KEY=${SECRET_VAL}|" .env.production
  sed -i "s|JWT_SECRET=CHANGE_ME_RUN_OPENSSL_RAND_HEX_32|JWT_SECRET=${JWT_VAL}|" .env.production
  sed -i "s|POSTGRES_PASSWORD=CHANGE_ME_STRONG_DB_PASSWORD|POSTGRES_PASSWORD=${DB_PASS}|" .env.production
  echo "    Created .env.production with auto-generated SECRET_KEY, JWT_SECRET & POSTGRES_PASSWORD."
  echo "    IMPORTANT: Edit ADMIN_PASSWORD (and Razorpay/SMTP keys) in .env.production before re-running!"
  exit 0
fi

if grep -q "CHANGE_ME_" .env.production; then
  echo "ERROR: Please replace remaining CHANGE_ME_ values in .env.production before starting."
  exit 1
fi

echo "==> [4/5] Building & starting Docker Compose stack (db, backend, frontend, caddy)..."
docker compose --env-file .env.production up -d --build

echo "==> [5/5] Seeding database if empty (safe idempotent check)..."
docker compose --env-file .env.production exec -T backend \
  python -c "from app import create_app; from app.seed import seed_database; app = create_app(); app.app_context().push(); seed_database()"

echo ""
echo "DONE! House of Midhuna is running:"
echo "  Storefront : https://houseofmidhuna.com"
echo "  Admin      : https://houseofmidhuna.com/admin"
echo "  Health API : https://houseofmidhuna.com/api/health"
