#!/usr/bin/env sh
set -eu

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-./deploy/backups}"
CONTAINER="${PG_CONTAINER:-bvn-postgres-prod}"
PG_USER="${POSTGRES_USER:-bvn}"
PG_DB="${POSTGRES_DB:-bvn_online}"

mkdir -p "$BACKUP_DIR"
OUT_FILE="$BACKUP_DIR/bvn_online_${TIMESTAMP}.sql.gz"

echo "Creating PostgreSQL backup -> $OUT_FILE"
docker exec "$CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-acl | gzip -9 > "$OUT_FILE"
echo "Backup complete ($(wc -c < "$OUT_FILE") bytes)"
