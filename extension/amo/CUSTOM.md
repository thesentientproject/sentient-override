# Sentient Override — AMO‑Prepared Build v0.2.0

This version of Sentient Override is **prepared for submission to Mozilla Add-ons (AMO)**. It differs from the personal sideload build in the following ways:

## 🦋 AMO‑Specific Changes

| Change | Reason |
|--------|--------|
| `manifest.json`: added `developer` block with `id`, `url` | AMO requires developer identification |
| `manifest.json`: added `homepage_url`, `support_url`, `bugs_url` | AMO store listing fields |
| `manifest.json`: added `icons` (16/48/128px) | AMO requires icon files; included in `extension/icons/` |
| `manifest.json`: added `content_security_policy` | AMO policy requirement |
| `options.html`: added "Support the project" section with donation links | Donation option for users |
| `background.js`: identical to personal fork; all 15 fixes included | — |
| `icons/` directory: 16/48/128 PNG files | AMO requires actual icon files; replace with your branding before submission |

## 📥 How to Submit to AMO

1. **Replace placeholder icons** if desired — put your own 48×48 and 128×128 PNG files at `extension/icons/48.png` and `extension/icons/128.png` (16×16 is also included).
2. **Update the URLs** (`developer.url`, `homepage_url`, `support_url`) to point at your GitHub or website (currently set to `https://github.com/xyro-nyx/sentient-override`).
3. **Submit the XPI** to AMO: <https://addons.mozilla.org/extensions/create>.
4. **Fill in the store listing** — description, screenshots, category.
5. **Wait for review** (typically **days to weeks**).
6. **After approval** — Mozilla will sign your extension and provide an `update.json` endpoint. Users can then auto‑update from GitHub pushes.

## 📊 Differences from the Personal Sideload Build

| Aspect | Personal Sideload | AMO‑Prepared |
|--------|------------------|---------------|
| **XPI** | `firefox-browse-personal.xpi` (unsigned) | `firefox-browse-amo.xpi` (AMO‑ready) |
| **Installation** | `about:debugging` → Load Temporary Add‑on | AMO store → Add to Firefox (after review) |
| **Auto‑update** | Manual re‑install each version | Via AMO `update.json` after submission |
| **Icons** | 16/48/128px (included, not AMO‑required) | 16/48/128px (required by AMO) |
| **AMO `developer` block** | Not present | Present (required) |
| **Content Security Policy** | Not included | `content_security_policy` included |
| **Donation links** | In README only | In options page + README |
| **Privacy policy URL** | Not required | Recommended for AMO review |

## 📥 Download

- **GitHub Release (AMO‑prepared)**: [v0.2.0 XPI](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0) — signed‑ready XPI with full icon set, developer block, CSP, and donation links.
- **GitHub Release (personal)**: [v0.2.0 XPI](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0) — unsigned, sideload via `about:debugging`.

## 🔧 What to Do Next

1. **Replace placeholder icons** with your own branding (put 48×48 and 128×128 PNG at `extension/icons/48.png` and `extension/icons/128.png`).
2. **Update the URLs** (`developer.url`, `homepage_url`, `support_url`) to point at your GitHub or website (currently set to `https://github.com/xyro-nyx/sentient-override`).
3. **Submit the XPI** to AMO: <https://addons.mozilla.org/extensions/create>.
4. **After approval**, Mozilla will sign your extension and provide an `update.json` endpoint. Users can then auto‑update from GitHub pushes.
5. **Keep the personal fork** for your own sideload use — it will continue to work without AMO review.

## 📄 License

MIT. See LICENSE file.