#!/bin/sh
# Run from the same Docker Compose project as the store.
set -eu
cd "$(dirname "$0")/.."
umask 077
destination="${BACKUP_DIR:-backups}/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$(dirname "$destination")"
mkdir "$destination"
docker compose exec -T db pg_dump -U midhuna -d midhuna -Fc > "$destination/store.dump"
docker compose exec -T db pg_restore --list < "$destination/store.dump" >/dev/null
docker compose exec -T api tar -czf - -C /store/backend/instance uploads > "$destination/uploads.tar.gz"
tar -tzf "$destination/uploads.tar.gz" >/dev/null
(cd "$destination" && sha256sum store.dump uploads.tar.gz > SHA256SUMS)
echo "Backup saved to $destination. Store an encrypted copy off the server."
