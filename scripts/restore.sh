#!/usr/bin/env bash
#
# Puts a saved copy into a NEW database. It never changes an existing one.
#
# Usage: npm run restore <copy> <new database name>

set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo 'Use: npm run restore <copy> <new database name>' >&2
  exit 1
fi
copy=$1
new_database=$2
export PGHOST=${PGHOST:-/var/run/postgresql}

# The tables give access to this role, which a new computer does not have yet.
psql --quiet --dbname=postgres --set=ON_ERROR_STOP=1 <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hisaab_app') THEN
    CREATE ROLE hisaab_app NOLOGIN;
  END IF;
  GRANT hisaab_app TO CURRENT_USER;
END $$;
SQL

createdb "$new_database" # Stops here when that database already exists.
pg_restore --exit-on-error --no-owner --dbname="$new_database" "$copy"

echo "Restored into $new_database. To open it:"
echo "  DATABASE_URL='postgresql:///$new_database?host=$PGHOST' npm start"
