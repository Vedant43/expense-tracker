#!/usr/bin/env bash
#
# Runs on the server. Replaces the installed app with the one this script came with.
# When the new one does not start, the old one is put back.
#
# Usage: sudo bash hisaab-update/scripts/update-server.sh

set -euo pipefail

new_files=$(cd "$(dirname "$0")/.." && pwd)
app=${APP_FOLDER:-/opt/hisaab}
next="$app.next"
previous="$app.previous"

if [[ $EUID -ne 0 ]]; then
  echo 'Run this with sudo.' >&2
  exit 1
fi
if [[ ! -x $app/runtime/bin/node || ! -d $new_files/dist ]]; then
  echo "Expected Hisaab in $app and an update in $new_files." >&2
  exit 1
fi

answers() {
  # The app listens only after it has reached the database and updated its tables.
  curl --fail --silent --output /dev/null --retry 15 --retry-connrefused --retry-delay 1 \
    http://127.0.0.1:3000/
}

echo 'Preparing the new version'
rm -rf "$next"
cp -a "$app" "$next" # Keeps what an update does not bring, such as Node itself.
for name in db dist scripts src package.json package-lock.json; do
  rm -rf "${next:?}/$name"
  cp -R "$new_files/$name" "$next/$name"
done
if ! cmp --silent "$app/package-lock.json" "$next/package-lock.json"; then
  echo 'Installing changed packages'
  (cd "$next" && PATH="$next/runtime/bin:$PATH" npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
fi
chown -R root:root "$next"
chmod -R a+rX,go-w "$next"

echo 'Backing up the database'
systemctl start hisaab-backup.service # Stops here when the backup fails.

echo 'Switching to the new version'
systemctl stop hisaab.service
rm -rf "$previous"
mv "$app" "$previous"
mv "$next" "$app"

if systemctl start hisaab.service && answers; then
  echo "Updated. The version before is kept in $previous."
  exit 0
fi

echo 'The new version did not start, so the old one is being put back.' >&2
systemctl stop hisaab.service || true
mv "$app" "$app.failed.$(date +%s)"
mv "$previous" "$app"
systemctl start hisaab.service
if answers; then
  echo 'The old version is running again. To see what went wrong:' >&2
else
  echo 'The old version does not answer either. To see why:' >&2
fi
echo '  sudo journalctl -u hisaab -n 50 --no-pager' >&2
exit 1
