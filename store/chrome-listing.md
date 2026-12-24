# Chrome Web Store listing kit — v0.2.3

Paste-ready fields for <https://chrome.google.com/webstore/devconsole>.
**Cost: $5 one-time** developer registration — and this single listing also
serves **Brave, Vivaldi and Kiwi** (they install from the Chrome Web Store).
Edge and Opera are separate, free submissions (bottom of this file).

## Submission basics

| Field | Value |
|---|---|
| File | `sentient-override-chromium.zip` — **must contain the placeholder config** (build commands below); never upload the `.crx` |
| Title | `Sentient Override` (≤ 45 chars) |
| Category | Developer Tools |
| Language | English |
| Privacy policy | <https://github.com/thesentientproject/sentient-override/blob/master/PRIVACY.md> |
| Icon | from the manifest (128×128 ✓) |
| Screenshots | 1280×800 (captured in the live test session → `screenshots/`) |

### Build the store artifact (never upload a build with your live token)

```bash
# from the repo root, after bash build.sh has produced build/chromium
cp config.example.json build/chromium/config.json
(cd build/chromium && zip -q -r -X ../../store/sentient-override-chromium-store.zip .)
# verify the package ships the placeholder config:
unzip -p store/sentient-override-chromium-store.zip config.json   # port 19989 / browse-firefox-local
```

## Summary (≤ 132 characters)

```
Drive your browser tabs from an AI agent running on your machine — navigate, click, fill, screenshot, clipboard. Fully local.
```

## Single purpose statement

```
Let an AI agent running locally on the user's machine drive and read the user's own browser tabs, on the user's explicit commands.
```

## Detailed description (paste)

```markdown
## What it does

Sentient Override lets an AI agent you already run (any MCP-capable agent)
drive your real browser tabs: navigate, click, fill forms, type, press keys,
wait for the page, take screenshots, read page text, pick elements and manage
the clipboard — in the tab you are looking at, with your logins.

## How it works

1. You run the local companion server from the open-source repo (Node or Bun).
2. Your agent connects to the companion over MCP (Model Context Protocol).
3. The companion relays commands to this extension, which executes them in your tabs.

Everything travels over localhost (127.0.0.1). Nothing goes to the internet.

## Features

- **17 tools:** status, tabs, navigate, snapshot, get_text, scroll, click,
  fill, type, press, wait_for, screenshot, wakeup, copy_text, paste_text,
  element_picker, get_picker_state
- **Always-on connection** — the link reports "reconnecting" instead of
  dropping while the browser sleeps or closes; queued commands wait for the
  browser to come back, and only your manual switch turns it off
- **Connection notifications** (optional, toggleable): connected, reconnected,
  companion unreachable
- **Manual on/off switch** and a state-aware "Test connection" button in settings
- **Safety modes** — Guards Off, Auto (default), Semi-auto, Full: Auto
  rate-limits and flags risky actions in the log, Semi-auto also refuses
  payment and password fields, Full additionally refuses deletes and form
  submits; a refused command returns an error naming the mode, changeable
  in settings

## Privacy

No data collection, no analytics, no internet traffic. The extension talks only
to 127.0.0.1 on your machine. Full policy: PRIVACY.md in the project repo.

## Requirements

- Chrome or any Chromium browser (Brave, Vivaldi, Kiwi…)
- The open-source companion server running locally — setup instructions in the
  repo README; the extension's settings page shows the connection state

## Support

xyro-nyx@proton.me · <https://github.com/thesentientproject/sentient-override>

---

**For reviewers:** the extension is inert until configured — it only talks to a
local companion server at 127.0.0.1 (open source, MIT, in the repo). No remote
code, no eval, no network destinations besides localhost. End-to-end check:
follow the repo README to run the companion, load the extension, open its
settings and press "Test connection".
```

## Permission justifications (paste per permission)

| Permission | Justification |
|---|---|
| `host_permissions: <all_urls>` | The agent must read and act in whatever page the user directs it to; content scripts are injected on demand into those tabs only, all on the user's own machine. |
| `tabs` | Enumerate, open, switch and inspect the tabs the user's agent is commanded to work on; capture the visible tab for the screenshot tool. |
| `scripting` | Inject the click/type/scroll/snapshot logic into the pages the user's agent is working on. |
| `storage` | Store the user's companion address, token and preferences locally. |
| `alarms` | Keep the local companion connection alive inside the Manifest V3 service worker. |
| `sessions` | Read and restore recently closed tabs for the agent's session-management tools. |
| `clipboardRead` | The agent's `copy_text` tool reads page content/selection into the clipboard at the user's explicit request; nothing leaves the device. |
| `clipboardWrite` | The agent's `paste_text` tool writes text into pages at the user's explicit request; nothing leaves the device. |
| `notifications` | Notify the user when the local companion link connects, reconnects or is lost. |

## Data safety form

- **Does this extension collect or transfer user data?** → **No.**
  (Page content, screenshots and clipboard are processed entirely on-device;
  the only network destination is 127.0.0.1. Consistent with the AMO
  declaration `data_collection_permissions: none`.)

## Checklist

1. (Once) Pay the **$5** one-time developer registration → Chrome Web Store
   Developer Dashboard.
2. New item → upload `sentient-override-chromium-store.zip`.
3. Paste Title, Summary, detailed description; set category/language.
4. Paste the permission justifications; answer Data safety = No; add the
   privacy policy URL.
5. Add 1280×800 screenshots; **Submit for review** (typically 1–3 days).
6. One approved listing serves Chrome, Brave, Vivaldi and Kiwi.

## Edge (free) and Opera (free)

- **Edge:** <https://partner.microsoft.com/dashboard/microsoftedge/public/login>
  → register (free, individual account, Microsoft account required) →
  *Microsoft Edge Add-ons* → new extension → upload the **same zip** → fill
  title/summary/description/logo → submit.
- **Opera:** <https://addons.opera.com/developer/> → free Opera account →
  upload the **same zip** → description → submit.

No extra code or build is needed for either.
