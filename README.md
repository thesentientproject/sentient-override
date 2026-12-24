# Sentient Override

A browser extension that lets an AI agent drive your real browser tabs. The agent
sends commands over a local companion server; the extension runs them in the tab
you are looking at, with your logins.

Firefox — desktop and Android — and Chromium builds both ship the full
toolset. MIT licensed.

The link stays up: while the browser sleeps, Android kills it, or the PC
reboots, the companion reports `reconnecting` instead of dropping — tools wait
for the browser to come back. Only the settings switch turns the link off, and
the extension notifies you when it connects, reconnects, or is lost.

## Install (Firefox)

1. Download `sentient-override-firefox.xpi` from the
   [latest release](https://github.com/thesentientproject/sentient-override/releases/latest).
   Keep the `.xpi` extension. Firefox only accepts add-ons whose name ends in
   `.xpi`; a download that arrives as `.zip` is rejected as corrupt. If the
   `.xpi` still loads as corrupt, grab `sentient-override-firefox.zip` instead,
   unzip it, and select the `manifest.json` inside the folder when Firefox
   asks for the add-on file.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the `.xpi` file.
4. The add-on loads and stays until Firefox restarts. Load it again after a restart.

## Install (Chromium)

1. Download `sentient-override-chromium.crx` from the
   [latest release](https://github.com/thesentientproject/sentient-override/releases/latest).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Drag the `.crx` file onto the page to install it. If your browser rejects
   the file, download `sentient-override-chromium.zip`, unzip it, and use
   **Load unpacked** instead.
4. Click the toolbar icon to open settings and continue with the connection
   steps below.

## Connect an agent

The extension talks only to `127.0.0.1`. Nothing leaves the machine.

1. Start the companion server (requires [Bun](https://bun.sh)):

   ```bash
   bun server/server.js
   ```

2. Open the extension settings (click the toolbar icon).
3. Click **Rotate Config**, then **Copy Prompt**. You get one line:

   ```text
   SENTIENT_OVERRIDE:port=19989;token=<token>;ver=0.2.3;suffix=<suffix>
   ```

4. Paste that line into your agent's MCP configuration. Point the agent at the
   companion server:

   ```bash
   opencode mcp add sentient-override --global -- bun /path/to/server/server.js
   ```

5. Check the connection on the settings page with **Test connection**.

## Tools

Both builds ship the same toolset:

| Tool | What it does |
|---|---|
| `status` | Report connection state (connected / reconnecting / off), extension version, and offered tools |
| `wakeup` | Ping the extension to prove it is alive and kick its Android background poll |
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

The Chromium build is the same code behind a `service_worker` manifest and a
`browser`/`chrome` shim, so it loads in Chrome, Brave, Opera, Arc, and Vivaldi.

## Safety

The background script enforces limits before any action runs:

- **Rate limit.** One action per second; after ten quick actions it pauses
  until two seconds of quiet.
- **Sensitive actions.** `payment`, `password`, `delete`, and `form_submit`
  are detected from the whole tool call. What happens to them depends on the
  mode.

Settings has a safety switch and three confirmation modes:

- **Guards off** — no rate limit, no flagging, nothing blocked.
- **Auto** (default) — rate limited and flagged, every action runs.
- **Semi-auto** — additionally refuses `payment` and `password`.
- **Full** — additionally refuses `delete` and `form_submit`.

A refused action returns
`[safety=<mode> blocked] <type> action refused — change mode in settings to run it`.
Preferences persist between sessions.

## Build from source

```bash
bash build.sh                 # writes the Firefox XPI and the Chromium CRX
```

`build.sh` copies `config.json` into `extension/personal/` so the extension and
the companion server share a port and token, then packs both browsers. The
Chromium CRX is signed by `tools/make-crx.mjs` with `crx-key.pem`, which the
script generates on first run and never commits — keep the file, or the
extension id changes on every rebuild. Edit `config.json` (or set `BROWSE_PORT`
/ `BROWSE_TOKEN`) to change port and token.

## Repository layout

```text
sentient-override/
├── extension/personal/   # extension source (manifest v3, both browsers)
├── server/server.js      # local MCP companion (Bun)
├── config.example.json   # port/token template
├── tools/make-crx.mjs    # CRX3 signer for the Chromium build
├── test/                 # 17-tool drive harness + test site
└── build.sh
```

## Roadmap

- Read-only mode: inspection tools only.
- Scheduled runs: repeat a sequence on a timer.
- Browser coverage: test Brave, Opera, Arc, and Vivaldi.

Not planned: a visual workflow builder, voice input, file generation, and a file
picker. Each one pulls the project away from a prompt-driven, loopback-only model.

## Related repositories

In order:

1. [xyro-nyx](https://github.com/xyro-nyx) — profile and project index
2. [thesentientproject.github.io](https://github.com/xyro-nyx/thesentientproject.github.io) — project website
3. [sentient-inference](https://github.com/thesentientproject/sentient-inference) — AI inference gateway
4. **This repository** — browser extension for AI agents
5. [netmoat](https://github.com/xyro-nyx/netmoat) — no-root Android firewall

## License

[MIT](LICENSE).
