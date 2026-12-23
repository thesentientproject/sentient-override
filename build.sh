#!/usr/bin/env bash
# Build sentient-override-firefox.xpi from extension/personal/.
# The companion server (server/server.js) and the extension must agree on
# port/token in config.json at the repo root.
set -euo pipefail
cd "$(dirname "$0")"

[ -f config.json ] || cp config.example.json config.json
cp config.json extension/personal/config.json

find extension/personal -exec touch -t 202601010000 {} +
rm -f sentient-override-firefox.xpi
(cd extension/personal && zip -q -r -X ../../sentient-override-firefox.xpi .)
echo "Built sentient-override-firefox.xpi"
