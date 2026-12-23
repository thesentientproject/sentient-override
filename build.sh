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

# Same content as a plain .zip: the fallback for downloads Firefox rejects.
rm -f sentient-override-firefox.zip
(cd extension/personal && zip -q -r -X ../../sentient-override-firefox.zip .)
echo "Built sentient-override-firefox.zip"

# Chromium build: identical sources, manifest v3 service-worker background,
# packed as a real CRX3 (tools/make-crx.mjs signs it with crx-key.pem).
rm -rf build/chromium
mkdir -p build/chromium
cp -rp extension/personal/. build/chromium/
python3 - <<'PYEOF'
import json
with open("extension/personal/manifest.json") as f:
    manifest = json.load(f)
manifest["background"] = {"service_worker": "background.js"}
# browser_specific_settings is Firefox-only; Chromium ignores it, and stripping
# it keeps the CRX manifest valid for every Chromium-based store and browser.
manifest.pop("browser_specific_settings", None)
with open("build/chromium/manifest.json", "w") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write("\n")
PYEOF
rm -f sentient-override-chromium.zip sentient-override-chromium.crx
(cd build/chromium && zip -q -r -X ../../sentient-override-chromium.zip .)
node tools/make-crx.mjs sentient-override-chromium.zip sentient-override-chromium.crx crx-key.pem
echo "Built sentient-override-chromium.zip + sentient-override-chromium.crx"
