# Sentient Override — Personal Build v0.2.1

This is the **personal sideload** version of Sentient Override, built for Firefox Android on Termux/OpenCode. It's an unsigned add‑on, so Firefox Android stable won't install it permanently. Load it as a temporary add‑on via `about:debugging` remote debugging.

## 📦 Download

- **GitHub Release**: [latest release](https://github.com/xyro-nyx/sentient-override/releases/latest) — direct download, includes all icons (16/48/128px) and built manifest.
- Clone this repo and run `./build.sh` to rebuild from source.

## 🛠️ Installation

1. **Load in Firefox Android**:
   - Open `about:debugging#/runtime/this-firefox`.
   - Click **Load Temporary Add-on…**.
   - Select `extension/personal/sentient-override-firefox.xpi` (or the released XPI).

2. **Connect your MCP agent**:
   ```jsonc
   {
     "mcp": {
       "servers": {
         "sentient-override": {
           "type": "local",
           "command": "bun /absolute/path/to/sentient-override/server/server.js"
         }
       }
     }
   }
   ```

## 🛠️ Server

    bun server/server.js            # or via OpenCode MCP (already configured)
    BROWSE_PORT=19990 BROWSE_TOKEN=... bun server/server.js   # overrides

## 🛠️ Differences from the AMO‑prepared build

| Aspect | Personal Build | AMO‑Prepared Build |
|--------|---------------|---------------------|
| **XPI** | `sentient-override-firefox.xpi` (unsigned) | `sentient-override-amo.xpi` (AMO‑ready) |
| **Installation** | `about:debugging` → Load Temporary Add‑on | AMO store → Add to Firefox (after review) |
| **Auto‑update** | Manual re‑install each version | Via AMO `update.json` after submission |
| **Icons** | 16/48/128px (included) | 16/48/128px (required) |
| **AMO `developer` block** | Not present | Present (required) |
| **CSP** | Not required | `content_security_policy` included |
| **Donation links** | In README only | In options page + README |

## 🛠️ What changed vs upstream 0.1.0

Extension: all‑windows tab listing; create tabs in the last‑focused normal window; `tabs` activate/restore/recent; screenshot brings the tab/window front, captures by windowId, retries 3x; navigate waits for real load; click waits for navigation settle; internal pages (about:/moz‑extension:) return info instead of scripting errors; `snapshot mode=text`, `get_text` (paged innerText), `scroll`; `wait_for urlContains`; wake listeners (tabs/windows events) in addition to alarms; options page "Test connection" button.

Server: commands wait up to their timeout for the extension to wake instead of failing instantly; `status` answered locally with connection/capability/queue diagnostics; `/hello` + richer `/health`; per‑tool timeouts (60s navigate/snapshot/get_text/screenshot); env overrides for port/token.

## ⚠️ Platform limits that remain (cannot be fixed in add‑on code)

- Android may freeze Firefox in the background (MIUI battery saver): commands then wait/timeout until Firefox is foreground again. Split‑screen with your MCP client works best.
- Screenshots need the target tab visible/active in Firefox UI.
- Firefox blocks arbitrary eval/CDP from add‑ons — no network capture, no JS console access.

## 📄 License

MIT. See LICENSE file.