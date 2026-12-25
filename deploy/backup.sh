#!/bin/sh
# Daily database backup; keeps 30 days. Cron: 0 2 * * * /path/to/deploy/backup.sh
# COMPOSE selects the stack, default production.
set -eu
cd "$(dirname "$0")/.."
COMPOSE=${COMPOSE:-"docker compose --env-file .env -f deploy/compose.yaml"}
mkdir -p backups
umask 077
file="backups/grindly-$(date +%Y%m%d-%H%M%S).dump"
$COMPOSE exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$file.part"
mv "$file.part" "$file"
find backups -name 'grindly-*.dump' -mtime +30 -delete
echo "$file"
