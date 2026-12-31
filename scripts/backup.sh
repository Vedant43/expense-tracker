#!/usr/bin/env bash
#
# Saves a copy of the database, and deletes copies older than 30 days.
#
# Usage: npm run backup
# BACKUP_FOLDER chooses where. A folder on another disk, or one that syncs to the
# cloud, also protects you when this computer breaks.

set -euo pipefail

database=${DATABASE_URL:-postgresql:///hisaab?host=/var/run/postgresql}
folder=${BACKUP_FOLDER:-$HOME/hisaab-backups}
keep_days=30

umask 077 # Only you can read the copies.
mkdir -p "$folder"
name="hisaab-$(date +%Y-%m-%d-%H%M%S).dump"

# Written under another name first, so a half-finished copy never looks complete.
unfinished="$folder/.$name.unfinished"
trap 'rm -f "$unfinished"' EXIT
pg_dump --format=custom --file="$unfinished" --dbname="$database"
pg_restore --list "$unfinished" >/dev/null # Fails when the file cannot be read back.
mv "$unfinished" "$folder/$name"

# Runs only after a new copy was saved, so the last good one is never deleted.
find "$folder" -maxdepth 1 -type f -name 'hisaab-????-??-??-??????.dump' \
  -mtime "+$keep_days" -delete

echo "Saved $folder/$name"
