#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script for Hostinger VPS (keeps 14 days of rotating backups)
# Cron example: 0 3 * * * /opt/house_of_miduna_website/deploy/backup-db.sh

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${REPO_DIR}/backups"
mkdir -p "$BACKUP_DIR"

set -a
source "${REPO_DIR}/.env.production"
set +a

STAMP="$(date +%Y-%m-%d_%H%M)"
OUT="${BACKUP_DIR}/hom_pg_${STAMP}.dump"

docker compose -f "${REPO_DIR}/docker-compose.yml" --env-file "${REPO_DIR}/.env.production" exec -T db \
  pg_dump -U "${POSTGRES_USER:-hom_user}" -d "${POSTGRES_DB:-houseofmidhuna}" --format=custom > "$OUT"

find "$BACKUP_DIR" -name "hom_pg_*.dump" -mtime +14 -delete
echo "Backup saved: $OUT"
