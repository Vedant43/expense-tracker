#!/usr/bin/env bash
#
# Packs the last commit, with its built screens, into one file for the server.
#
# Usage: npm run package

set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -n $(git status --porcelain --untracked-files=no) ]]; then
  echo 'Commit your changes first, so that you know what is on the server.' >&2
  exit 1
fi

npm run build
file=hisaab-update.tar
git archive --format=tar --prefix=hisaab-update/ --output="$file" HEAD \
  db scripts src package.json package-lock.json
tar --append --file="$file" --transform='s,^,hisaab-update/,' dist
gzip --force "$file"

echo "Made $PWD/$file.gz from $(git log -1 --format='%h %s')"
if command -v wslpath >/dev/null; then echo "In Windows: $(wslpath -w "$PWD/$file.gz")"; fi
