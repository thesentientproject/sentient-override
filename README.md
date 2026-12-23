# Sentient Override

A browser extension that lets an AI agent drive your real browser tabs. The agent
sends commands over a local companion server; the extension runs them in the tab
you are looking at, with your logins.

Firefox is the primary target and has the full toolset. MIT licensed.

## Install (Firefox)

1. Download `sentient-override-firefox.xpi` from the
   [latest release](https://github.com/xyro-nyx/sentient-override/releases/latest).
   Keep the `.xpi` extension. Firefox only accepts add-ons whose name ends in
   `.xpi`; a download that arrives as `.zip` is rejected as corrupt.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the `.xpi` file.
4. The add-on loads and stays until Firefox restarts. Load it again after a restart.

For a permanent install, the extension must be signed by Mozilla Add-ons. That
build is prepared in `extension/amo/` and is not distributed here.

## Connect an agent

The extension talks only to `127.0.0.1`. Nothing leaves the machine.

1. Start the companion server (requires [Bun](https://bun.sh)):

   ```bash
   bun server/server.js
   ```

2. Open the extension settings (click the toolbar icon).
3. Click **Rotate Config**, then **Copy Prompt**. You get one line:

   ```text
   SENTIENT_OVERRIDE:port=19989;token=<token>;ver=0.2.1;suffix=<suffix>
   ```

4. Paste that line into your agent's MCP configuration. Point the agent at the
   companion server:

   ```bash
   opencode mcp add sentient-override --global -- bun /path/to/server/server.js
   ```

5. Check the connection on the settings page with **Test connection**.

## Tools

Firefox build:

| Tool | What it does |
|---|---|
| `status` | Report the extension version and the tools it offers |
| `navigate` | Open a URL in a new or existing tab |
| `tabs` | List all windows, open, close, activate, and restore closed tabs |
| `snapshot` | List interactive elements as refs (`e1`, `e2`, …) or readable text |
| `get_text` | Read page text in pages, with `offset` and `length` |
| `scroll` | Scroll by amount, to an edge, or to an element |
| `click` | Click a ref or CSS selector, then wait for navigation |
| `fill` | Set the value of an input, textarea, or select |
| `type` | Type text into the focused element or a given ref |
| `press` | Send a key press |
| `wait_for` | Wait for text, a selector, or a URL fragment |
| `screenshot` | Capture the visible tab area to a PNG or JPEG file |
| `copy_text` | Copy an element's text or the current selection to the clipboard |
| `paste_text` | Paste clipboard text into a field |
| `element_picker` | Annotate the page with refs and return the reference map |
| `get_picker_state` | Return the reference map from the last pick |

Chromium build: experimental. The shared background script uses the Firefox
`browser.*` promise API, so Chromium-based browsers need a small shim before the
same tools work there. Tracked in the roadmap below; do not expect it to load
today.

## Safety

The background script enforces three limits before any action runs:

- **Rate limit.** One action per second.
- **Consecutive actions.** Ten actions, then the extension asks again.
- **Sensitive actions.** `payment`, `password`, `delete`, and `form_submit`
  require confirmation.

Settings has a safety switch and three confirmation modes: auto, semi-auto
(risky actions only, the default), and full. Preferences persist between sessions.

## Build from source

```bash
bash build.sh                 # writes sentient-override-firefox.xpi
```

`build.sh` copies `config.json` into `extension/personal/` so the extension and
the companion server share a port and token, then zips the folder. Edit
`config.json` (or set `BROWSE_PORT` / `BROWSE_TOKEN`) to change them.

## Repository layout

```text
sentient-override/
├── extension/personal/   # Firefox build (manifest v3)
├── extension/amo/        # AMO-prepared build, not distributed here
├── server/server.js      # local MCP companion (Bun)
├── config.example.json   # port/token template
└── build.sh
```

## Roadmap

- Read-only mode: inspection tools only.
- Scheduled runs: repeat a sequence on a timer.
- Chromium support: package the `browser.*` shim so the Chromium build loads.
- Browser coverage: test Brave, Opera, Arc, and Vivaldi.

Not planned: a visual workflow builder, voice input, file generation, and a file
picker. Each one pulls the project away from a prompt-driven, loopback-only model.

## Related repositories

In order:

1. [xyro-nyx](https://github.com/xyro-nyx) — profile and project index
2. [thesentientproject.github.io](https://github.com/xyro-nyx/thesentientproject.github.io) — project website
3. [sentient-inference](https://github.com/xyro-nyx/sentient-inference) — AI inference gateway
4. **This repository** — browser extension for AI agents
5. [netmoat](https://github.com/xyro-nyx/netmoat) — no-root Android firewall

## License

[MIT](LICENSE).
