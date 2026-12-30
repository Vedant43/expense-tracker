#!/usr/bin/env bash
#
# Runs a command against a temporary PostgreSQL server, which is deleted afterwards.
# Your real database is never touched.
#
# Usage: scripts/with-postgres.sh <command>
# The command can connect using $TEST_DATABASE_URL.

set -euo pipefail

postgres_bin=$(find /usr/lib/postgresql -maxdepth 2 -name bin | sort -V | tail -1)
port=${TEST_POSTGRES_PORT:-5544}
data_folder=$(mktemp -d)

stop_server() {
  "$postgres_bin/pg_ctl" -D "$data_folder" stop -m immediate >/dev/null 2>&1 || true
  rm -rf "$data_folder"
}
trap stop_server EXIT

"$postgres_bin/initdb" -D "$data_folder" -U postgres --auth=trust >/dev/null
"$postgres_bin/pg_ctl" -D "$data_folder" -l "$data_folder/log" -w start \
  -o "-p $port -h 127.0.0.1 -k '' -F" >/dev/null

export PGHOST=127.0.0.1 PGPORT=$port PGUSER=postgres
# The same kind of role the README creates for the real database: not a superuser.
createuser --createrole tester

export TEST_DATABASE_URL="postgresql://postgres@127.0.0.1:$port/postgres"
"$@"
