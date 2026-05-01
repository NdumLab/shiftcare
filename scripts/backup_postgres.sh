#!/bin/sh
set -eu

backup_dir="${BACKUP_DIR:-/backups}"
retention_days="${BACKUP_RETENTION_DAYS:-14}"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="${backup_dir}/${POSTGRES_DB}_${timestamp}.dump"

mkdir -p "$backup_dir"

export PGPASSWORD="$POSTGRES_PASSWORD"

pg_dump \
  --host="${POSTGRES_HOST:-postgres}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="$POSTGRES_USER" \
  --dbname="$POSTGRES_DB" \
  --format=custom \
  --no-owner \
  --file="$target"

gzip -f "$target"
find "$backup_dir" -type f -name "${POSTGRES_DB}_*.dump.gz" -mtime "+${retention_days}" -delete

echo "Backup written to ${target}.gz"
