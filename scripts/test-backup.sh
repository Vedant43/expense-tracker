#!/usr/bin/env bash
#
# Proves that a copy can really be restored: saves one, restores it, and compares
# every table. Uses a temporary PostgreSQL server, never your own.
#
# Usage: npm run test:backup

set -euo pipefail

if [[ -z ${TEST_DATABASE_URL:-} ]]; then
  exec "$(dirname "$0")/with-postgres.sh" "$0"
fi

here=$(cd "$(dirname "$0")" && pwd)
# The same kind of role as on the real computer: not a superuser.
export PGUSER=tester
createdb --username=postgres --owner=tester original
psql --username=postgres --quiet --command='ALTER ROLE tester CREATEDB'
export DATABASE_URL="postgresql://tester@$PGHOST:$PGPORT/original"
export BACKUP_FOLDER
BACKUP_FOLDER=$(mktemp -d)
trap 'rm -rf "$BACKUP_FOLDER"' EXIT

fail() {
  echo "FAILED: $1" >&2
  exit 1
}

printf 'a long password\na long password\n' | node "$here/../src/server/cli/users.ts" add sample
psql --quiet "$DATABASE_URL" --command="
  INSERT INTO money_in (user_id, id, happened_at, amount, account_id, subcategory_id)
  SELECT a.user_id, gen_random_uuid(), '2026-01-31 23:59:58', 50000, a.id, s.id
    FROM accounts a JOIN subcategories s ON s.user_id = a.user_id
   WHERE a.name = 'SBI' AND s.name = 'Salary'"

old_copy="$BACKUP_FOLDER/hisaab-2020-01-01-000000.dump"
other_file="$BACKUP_FOLDER/holiday-photo.jpg"
touch --date='40 days ago' "$old_copy" "$other_file"
"$here/backup.sh"
[[ ! -e $old_copy ]] || fail 'a copy older than 30 days was kept'
[[ -e $other_file ]] || fail 'a file that is not a copy was deleted'

copy=$(ls "$BACKUP_FOLDER"/hisaab-*.dump)
"$here/restore.sh" "$copy" restored
if "$here/restore.sh" "$copy" restored 2>/dev/null; then
  fail 'an existing database was overwritten'
fi

# Everything as text, in a fixed order.
read_everything() {
  local tables table
  tables=$(psql --no-align --tuples-only --dbname="$1" --command="
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename")
  for table in $tables; do
    echo "== $table"
    psql --no-align --tuples-only --dbname="$1" --command="SELECT t FROM \"$table\" t ORDER BY t::text"
  done
}
[[ $(read_everything original) == *50000* ]] || fail 'the sample entry is missing'
diff <(read_everything original) <(read_everything restored) || fail 'the restored data differs'

# The app itself must accept the restored database.
DATABASE_URL="postgresql://tester@$PGHOST:$PGPORT/restored" node "$here/../src/server/cli/migrate.ts"
echo 'The restored copy is identical.'
