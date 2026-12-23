#!/usr/bin/env sh
set -eu

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz>" >&2
  exit 1
fi

BACKUP_FILE="$1"
CONTAINER="${PG_CONTAINER:-bvn-postgres-prod}"
PG_USER="${POSTGRES_USER:-bvn}"
PG_DB="${POSTGRES_DB:-bvn_online}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

echo "Restoring $BACKUP_FILE into $CONTAINER ($PG_DB)..."
gunzip -c "$BACKUP_FILE" | docker exec -i "$CONTAINER" psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$PG_DB"
echo "Restore complete."
