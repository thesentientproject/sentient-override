# Sentient Override — AMO‑Prepared Build v0.2.1

This version of Sentient Override is **prepared for submission to Mozilla Add-ons (AMO)**. It differs from the personal sideload build in the following ways:

## 🦋 AMO‑Specific Changes

| Change | Reason |
|--------|--------|
| `manifest.json`: added `developer` block with `id`, `url` | AMO requires developer identification |
| `manifest.json`: added `homepage_url`, `support_url`, `bugs_url` | AMO store listing fields |
| `manifest.json`: added `icons` (16/48/128px) | AMO requires icon files; included in `extension/icons/` |
| `manifest.json`: added `content_security_policy` | AMO policy requirement |
| `background.js`, settings, icons: identical to the personal build | — |
| `icons/` directory: 16/48/128 PNG files | AMO requires icon files; already gateway-branded |

## 📥 How to Submit to AMO

1. Icons are ready — the gateway mark ships at `extension/amo/icons/` (16/48/128px).
2. **Update the URLs** (`developer.url`, `homepage_url`, `support_url`) to point at your GitHub or website (currently set to `https://github.com/xyro-nyx/sentient-override`).
3. **Submit the XPI** to AMO: <https://addons.mozilla.org/extensions/create>.
4. **Fill in the store listing** — description, screenshots, category.
5. **Wait for review** (typically **days to weeks**).
6. **After approval** — Mozilla will sign your extension and provide an `update.json` endpoint. Users can then auto‑update from GitHub pushes.

## 📊 Differences from the Personal Sideload Build

| Aspect | Personal Sideload | AMO‑Prepared |
|--------|------------------|---------------|
| **XPI** | `sentient-override-firefox.xpi` (unsigned) | `sentient-override-amo.xpi` (AMO‑ready) |
| **Installation** | `about:debugging` → Load Temporary Add‑on | AMO store → Add to Firefox (after review) |
| **Auto‑update** | Manual re‑install each version | Via AMO `update.json` after submission |
| **Icons** | 16/48/128px (included, not AMO‑required) | 16/48/128px (required by AMO) |
| **AMO `developer` block** | Not present | Present (required) |
| **Content Security Policy** | Not included | `content_security_policy` included |
| **Privacy policy URL** | Not required | Recommended for AMO review |

## 📥 Download

- **GitHub Release (AMO‑prepared)**: [latest release](https://github.com/xyro-nyx/sentient-override/releases/latest) — signed‑ready XPI with full icon set, developer block, CSP, and donation links.
- **GitHub Release (personal)**: [latest release](https://github.com/xyro-nyx/sentient-override/releases/latest) — unsigned, sideload via `about:debugging`.

## 🔧 What to Do Next

1. Icons are ready — the gateway mark ships at `extension/amo/icons/` (16/48/128px).
2. **Update the URLs** (`developer.url`, `homepage_url`, `support_url`) to point at your GitHub or website (currently set to `https://github.com/xyro-nyx/sentient-override`).
3. **Submit the XPI** to AMO: <https://addons.mozilla.org/extensions/create>.
4. **After approval**, Mozilla will sign your extension and provide an `update.json` endpoint. Users can then auto‑update from GitHub pushes.
5. **Keep the personal fork** for your own sideload use — it will continue to work without AMO review.

## 📄 License

MIT. See LICENSE file.