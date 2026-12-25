#!/bin/sh
# Restores a backup into a database. Without a name it restores into restore_test and prints row counts,
# which is the monthly restore test. To replace live data, stop the backend first and pass the live name.
set -eu
file=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
target=${2:-restore_test}
cd "$(dirname "$0")/.."
COMPOSE=${COMPOSE:-"docker compose --env-file .env -f deploy/compose.yaml"}
$COMPOSE exec -T db sh -c "dropdb --if-exists -U \"\$POSTGRES_USER\" '$target' && createdb -U \"\$POSTGRES_USER\" '$target'"
$COMPOSE exec -T db sh -c "pg_restore --exit-on-error --no-owner -U \"\$POSTGRES_USER\" -d '$target'" < "$file"
$COMPOSE exec -T db sh -c "psql -U \"\$POSTGRES_USER\" -d '$target' -tAc \"select 'users', count(*) from app_user union all select 'questions', count(*) from question union all select 'attempts', count(*) from attempt\""
