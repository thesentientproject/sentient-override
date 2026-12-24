# Firefox Add-ons (AMO) listing kit — v0.2.3

Paste-ready fields for a **listed** submission at
<https://addons.mozilla.org/developers/> (Developer Hub → **Submit a New
Add-on**). AMO signing is free and also makes the add-on installable in
Iceraven and other Firefox forks without any about:config changes.

## Submission basics

| Field | Value |
|---|---|
| File | `sentient-override-firefox.xpi` — **must contain the placeholder config**, see the build commands below |
| Version | 0.2.3 (from the manifest) |
| Category | Web Development (fallback: Other) |
| Support email | xyro-nyx@proton.me |
| Homepage | <https://github.com/thesentientproject/sentient-override> |
| Privacy policy | <https://github.com/thesentientproject/sentient-override/blob/master/PRIVACY.md> |
| License | MIT |
| Tags | automation, ai, mcp, developer-tools, browser-automation |
| Data practices | Manifest already declares `data_collection_permissions: none` |

### Build the store artifact (never upload a build with your live token)

```bash
cp config.example.json extension/personal/config.json
find extension/personal -exec touch -t 202601010000 {} +
(cd extension/personal && zip -q -r -X ../../store/sentient-override-firefox-store.xpi .)
unzip -p store/sentient-override-firefox-store.xpi config.json   # MUST show port 19989 / browse-firefox-local
```

(Run from the repo root. If the printed config shows anything other than the
placeholder values, delete the file and rebuild — never upload a package that
contains your real port/token.)

## Summary (≤ 250 characters)

```
Let an AI agent you run locally drive your real browser tabs: navigate, click, fill forms, type, scroll, take screenshots and use the clipboard — with your own logins. Fully local: nothing leaves your device.
```

## Description (paste into the rich editor)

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
  dropping while the browser sleeps or Android closes it; queued commands wait
  for the browser to come back, and only your manual switch turns it off
- **Connection notifications** (optional, toggleable): connected, reconnected,
  companion unreachable
- **Manual on/off switch** and a state-aware "Test connection" button in settings
- **Safety modes** — Guards Off, Auto (default), Semi-auto, Full: Auto
  rate-limits and flags risky actions in the log, Semi-auto also refuses
  payment and password fields, Full additionally refuses deletes and form
  submits; a refused command returns an error naming the mode, changeable
  in settings
- Works on Firefox for Android and desktop, and in Firefox forks such as
  Iceraven

## Privacy

No data collection, no analytics, no internet traffic. The extension talks only
to 127.0.0.1 on your machine. Full policy: PRIVACY.md in the project repo.

## Requirements

- A current Firefox (desktop or Android)
- The open-source companion server running locally — setup instructions in the
  repo README; the extension's settings page shows the connection state

## Support

xyro-nyx@proton.me · <https://github.com/thesentientproject/sentient-override>
```

## Notes for reviewers (paste into the reviewer-notes box)

```text
The extension is inert until configured: it only talks to a local companion
server at 127.0.0.1 (open source, MIT, in the repo). No remote code, no eval,
no network destinations besides localhost; config.json is bundled.

Host permission <all_urls> is required because the agent must read and act in
whatever tab the user directs it to (content scripts injected on demand).
clipboardRead/clipboardWrite serve the copy_text/paste_text tools at the
user's explicit request. notifications report the local link state.

End-to-end check: follow the repo README to run the companion, load the XPI,
open the extension's settings and press "Test connection".

Source code: https://github.com/thesentientproject/sentient-override (master, MIT).
```

## Screenshots

At least one, ideally 1280×800 (settings page + a driven tab). Captured in
the live test session, stored in `screenshots/`.

## Checklist

1. (Once) Free AMO developer account → Developer Hub.
2. Build the store XPI with the placeholder config; grep-verify no live token.
3. Submit a New Add-on → upload the XPI (manifest already has the store ID
   `sentient-override@xyro-nyx`).
4. Paste Summary, Description, reviewer notes; set category/tags/links.
5. Add screenshots; save draft; **Submit for review**.
6. After approval the same signed build installs on Firefox desktop, Firefox
   for Android, and Iceraven (signed = no about:config workaround needed).
