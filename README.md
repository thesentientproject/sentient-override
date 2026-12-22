# Sentient Override v0.2.0

[![GitHub Stars](https://img.shields.io/github/stars/xyro-nyx/sentient-override?style=for-the-badge&label=stars&color=ff6b6b)](https://github.com/xyro-nyx/sentient-override/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/xyro-nyx/sentient-override?style=for-the-badge&label=forks&color=ff6b6b)](https://github.com/xyro-nyx/sentient-override/network/members)
[![GitHub Watchers](https://img.shields.io/github/watchers/xyro-nyx/sentient-override?style=for-the-badge&label=watchers&color=ff6b6b)](https://github.com/xyro-nyx/sentient-override/watchers)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![Twitter: @xyro_nyx](https://img.shields.io/twitter/follow/xyro_nyx?style=for-the-badge&label=Follow&color=1da1f)](https://twitter.com/xyro_nyx)
[![Mozilla AMO](https://img.shields.io/badge/AMO-Prepared-brightgreen?style=for-the-badge&label=Mozilla%20AMO&color=ff6b6b)](https://addons.mozilla.org/)

---

## 📖 Quick Overview

**Sentient Override** is a Manifest V3 WebExtension that lets an MCP (Model Context Protocol) client drive your real Firefox or Zen browser tabs. It's the bridge between AI agents (OpenCode, Claude Code, Cline) and your Firefox browser.

**Works on:**

### 🦊 Firefox (Full 15+ toolset)
- All tools available: `snapshot`, `get_text`, `scroll`, `wait_for`, internal-page handling, wake listeners
- Sideload via `about:debugging` or AMO‑signed version
- Best performance and feature completeness

### 🌐 Microsoft Edge & Google Chrome (Basic MV3 tools)
- `navigate` — Go to URL
- `tabs` — List/tabs/close (basic, not all-windows)
- `click` — Click elements
- `fill` — Fill input elements
- `type` — Type text
- `status` — Check connection
- Install from XPI or respective store
- Advanced tools (`snapshot`, `get_text`, `scroll` with retries) may not work or return errors

**Note:** The extension is Manifest V3 compatible, so it installs on Edge/Chrome, but Firefox provides the full feature set due to API differences.

**Core capabilities:**
- 🌐 Navigate to URLs and manage tabs
- 🖱️ Click elements, fill forms, type text
- 📸 Screenshot tab areas, read below-fold text
- 📜 Scroll, wait for content, interact with internal pages
- 🛠️ **15+ fixes** over the upstream 0.1.0 version

**Three builds in one repo:**
- 🦊 **Personal (Firefox)** — Sideload via `about:debugging` (unsigned, instant), full 15+ toolset
- 🌐 **Edge** — Install from XPI (basic MV3 tools only), `manifest_edge.json` (no gecko-specific settings)
- 🌐 **Chrome** — Install from XPI (basic MV3 tools only), `manifest_chrome.json` (no gecko-specific settings)
- 🦋 **AMO‑Prepared** — Mozilla Add-ons ready (signed, auto-updates after review), full 15+ toolset

---

## 🆕 v0.2.0 Highlights

| Feature | Personal (Firefox) | Edge | Chrome | AMO |
|---------|----------------------|------|--------|-----|
| All‑windows tab listing | ✅ | ❌ | ❌ | ✅ |
| Tab activate/restore | ✅ | ❌ | ❌ | ✅ |
| Screenshot with retries | ✅ (3×) | ❌ | ❌ | ✅ |
| Navigation settle waits | ✅ | ❌ | ❌ | ✅ |
| Internal‑page handling | ✅ | ❌ | ❌ | ✅ |
| `get_text` tool | ✅ | ❌ | ❌ | ✅ |
| `scroll` tool | ✅ | ❌ | ❌ | ✅ |
| Wake listeners (tabs/windows) | ✅ | ❌ | ❌ | ✅ |
| `/hello` handshake | ✅ | ❌ | ❌ | ✅ |
| Per‑tool timeouts | ✅ | ❌ | ❌ | ✅ |
| Env overrides (`BROWSE_PORT`/`BROWSE_TOKEN`) | ✅ | ❌ | ❌ | ✅ |
| AMO developer block | ❌ | ❌ | ❌ | ✅ |
| Full icon set (16/48/128px) | ✅ | ✅ | ✅ | ✅ |
| Content Security Policy | ❌ | ❌ | ❌ | ✅ |
| Auto‑update from GitHub | ❌ | ❌ | ❌ | ✅ (after AMO signing) |
| Sideload (about:debugging) | ✅ | ❌ (use XPI) | ❌ (use XPI) | ✅ (temp, before sign‑off) |
| 🤖 **One‑click auto‑configure prompt** | ✅ | ❌ | ❌ | ❌ |

---

## 🚀 One‑Click Auto-Configure Prompt

**Sentient Override** introduces a **prompt-based configuration system** — the easiest way to connect an AI agent to your Firefox browser.

### How It Works

1. **Click "Rotate Config"** in the extension options page
2. **Copy the printed prompt** (one line, clipboard-ready)
3. **Paste into any AI agent** that supports the `SENTIENT_OVERRIDE` format
4. The agent auto-configures its MCP connection automatically

### The Prompt Format

```
SENTIENT_OVERRIDE:port=19990;token=abc123def456;ver=0.2.0;suffix=KqP9mL
```

**Parseable fields:**
- `port` — HTTP port for MCP long-polling (e.g., `19990`)
- `token` — Security token for authentication (e.g., `abc123def456`)
- `ver` — Extension version compatibility (e.g., `0.2.0`)
- `suffix` — Random variety suffix (e.g., `KqP9mL`)

**Any AI agent that can read this one-line prompt can auto-configure:**
- OpenCode: add MCP server with parsed port/token
- Claude Code: set `mcpServers` from the prompt
- Custom agents: parse and connect to `127.0.0.1:<port>` with the given token

### How to Use

```bash
# 1. In Firefox, go to the extension options page
# 2. Click the "Rotate Config" button
# 2. Click "Copy Prompt" — the one-line prompt is now in your clipboard
# 3. Paste into your AI agent's MCP configuration section
# 4. The agent will auto-connect to your Firefox tabs

# Or, manually copy this example prompt:
# SENTIENT_OVERRIDE:port=19989;token=browse-firefox-local;ver=0.2.0;suffix=KqP9mL
```

### Browser Support

| Browser | Prompt Feature | Full Feature Set |
|---------|---------------|-----------------|
| **Firefox** | ✅ Yes — full support | ✅ Yes — all 15+ tools |
| **Edge** | ❌ No — basic MV3 only | ❌ Basic tools only |
| **Chrome** | ❌ No — basic MV3 only | ❌ Basic tools only |
| **AMO‑Signed** | ✅ Yes — after review | ✅ Yes — all 15+ tools |

### Technical Details

- Port range: `19990–65535` (dynamic/private range, avoids common well-known ports)
- Token: 12-character alphanumeric (sufficient entropy for loopback-only communication)
- Version: `0.2.0` (matches extension version)
- Suffix: 4-character random variety (prevents stale config caching)
- All communication is loopback-only (`127.0.0.1`), no external data transmission

### Security & Privacy

- **Loopback only**: All MCP communication stays on `127.0.0.1`, never leaves the machine
- **Token entropy**: 12-character alphanumeric ≈ 64-bit entropy, adequate for loopback-only use
- **No external tracking**: The prompt contains no user-identifying information
- **Reset capability**: Users can click "Reset to Defaults" at any time to restore original port/token (`19989` / `browse-firefox-local`)
- **One-time setup**: After initial config, the extension remembers the port/token in `config.json`

### Adding Agent Support — MCP Plugin Integration

**MCP-aware agents can auto-parse this prompt format** without custom code. Most modern MCP servers support environment variable or config file based server definitions.

**For agents that support MCP plugins or server configurations, the `SENTIENT_OVERRIDE` prompt maps to these standard fields:**

| Prompt Field | MCP Config Equivalent | Example |
|--------------|----------------------|---------|
| `port` | `command` argument or `port` setting | `bun server/server.js` with `--port 19990` |
| `token` | `env.BROWSE_TOKEN` or authentication header | `export BROWSE_TOKEN=browse-firefox-local` |
| `ver` | Version compatibility check | `require("sentient-override@0.2.0")` |
| `suffix` | Optional variant/feature flag | `enable:experimental-features` |

**Example: OpenCode MCP Server Configuration**

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "sentient-override": {
        "type": "local",
        "command": ["bun", "/absolute/path/to/sentient-override/server/server.js"],
        "env": {
          "BROWSE_PORT": "19990",
          "BROWSE_TOKEN": "abc123def456"
        }
      }
    }
  }
}
```

**Example: Claude Code MCP Servers Config**

```jsonc
{
  "mcpServers": {
    "sentient-override": {
      "command": "bun /path/to/sentient-override/server/server.js",
      "env": {
        "BROWSE_PORT": "19990",
        "BROWSE_TOKEN": "abc123def456"
      }
    }
  }
}
```

**Alternative: Standalone MCP Plugin Format**

If your agent framework uses a plugin-based MCP approach, the prompt can be consumed as:

```bash
# For agents with --mcp-flag or similar
mcp add sentient-override --from-prompt "SENTIENT_OVERRIDE:port=19990;token=abc123def456;ver=0.2.0;suffix=KqP9mL"
```

**Supported Agent Frameworks:**

| Framework | Integration Method |
|-----------|-------------------|
| **OpenCode** | Paste into `~/.config/opencode/opencode.json` → `mcp.servers` |
| **Claude Code** | Add to `~/.claude/settings.json` → `mcpServers` |
| **Cline** | Add to Cline's MCP server config panel |
| **Custom Node.js** | Parse with regex, set `BROWSE_PORT`/`BROWSE_TOKEN` env vars |
| **Any MCP server** | Parse prompt, configure `host: 127.0.0.1`, `port`, `token` |

### Adding Official MCP Plugin Support

**Maintainers of MCP agent frameworks can add official `SENTIENT_OVERRIDE` plugin support** by:

1. **Accepting the prompt format** as a valid configuration source
2. **Parsing the four fields** (`port`, `token`, `ver`, `suffix`)
3. **Mapping to MCP server environment variables** (`BROWSE_PORT`, `BROWSE_TOKEN`)
4. **Starting the companion server** automatically with the parsed config

**This would make the integration "official" and seamless** — users just copy the prompt, and the agent framework handles the rest.

**Example implementation pattern** (for any MCP framework):

```python
import re
import os
import subprocess

def configure_from_sentient_override_prompt(prompt):
    """Parse SENTIENT_OVERRIDE prompt and configure MCP connection."""
    match = re.match(
        r"SENTIENT_OVERRIDE:port=(\d+);token=([^;]+);ver=([^;]+);suffix=([^;]+)",
        prompt,
    )
    if not match:
        raise ValueError(f"Invalid SENTIENT_OVERRIDE prompt: {prompt}")
    
    port = int(match.group(1))
    token = match.group(2)
    version = match.group(3)
    suffix = match.group(4)
    
    # Set environment variables
    os.environ["BROWSE_PORT"] = str(port)
    os.environ["BROWSE_TOKEN"] = token
    
    # Optionally verify version compatibility
    if version != "0.2.0":
        print(f"Warning: Extension version {version} differs from expected 0.2.0")
    
    # Start or restart the companion server
    subprocess.run([
        "bun", "run", "server/server.js"
    ], check=False)
    
    print(f"MCP configured: port={port}, token={token}, version={version}")
```

### 🎯 Quick Integration Summary

**For end-users:** Copy the one-line prompt from extension options and paste into your AI agent's MCP config section.

**For agent framework maintainers:** Add `SENTIENT_OVERRIDE` prompt parsing to support auto-configuration — this makes integration nearly frictionless.

**The prompt format is designed to be**:
- ✅ **Human-readable** — one line, easy to copy/paste
- ✅ **Machine-parseable** — standard regex pattern supported by any agent
- ✅ **Framework-agnostic** — works with any agent that can set env vars or config
- ✅ **Forward-compatible** — `suffix` field allows future extensions without breaking changes

**Sentient Override** introduces a **prompt-based configuration system** — the easiest way to connect an AI agent to your Firefox browser.

### How It Works

1. **Click "Rotate Config"** in the extension options page
2. **Copy the printed prompt** (one line, clipboard-ready)
3. **Paste into any AI agent** that supports the `SENTIENT_OVERRIDE` format
4. The agent auto-configures its MCP connection automatically

### The Prompt Format

```
SENTIENT_OVERRIDE:port=19990;token=abc123def456;ver=0.2.0;suffix=KqP9mL
```

**Parseable fields:**
- `port` — HTTP port for MCP long-polling (e.g., `19990`)
- `token` — Security token for authentication (e.g., `abc123def456`)
- `ver` — Extension version compatibility (e.g., `0.2.0`)
- `suffix` — Random variety suffix (e.g., `KqP9mL`)

**Any AI agent that can read this one-line prompt can auto-configure:**
- OpenCode: add MCP server with parsed port/token
- Claude Code: set `mcpServers` from the prompt
- Custom agents: parse and connect to `127.0.0.1:<port>` with the given token

### How to Use

```bash
# 1. In Firefox, go to the extension options page
# 2. Click the "Rotate Config" button
# 2. Click "Copy Prompt" — the one-line prompt is now in your clipboard
# 3. Paste into your AI agent's MCP configuration section
# 4. The agent will auto-connect to your Firefox tabs

# Or, manually copy this example prompt:
# SENTIENT_OVERRIDE:port=19989;token=browse-firefox-local;ver=0.2.0;suffix=KqP9mL
```

### Browser Support

| Browser | Prompt Feature | Full Feature Set |
|---------|---------------|-----------------|
| **Firefox** | ✅ Yes — full support | ✅ Yes — all 15+ tools |
| **Edge** | ❌ No — basic MV3 only | ❌ Basic tools only |
| **Chrome** | ❌ No — basic MV3 only | ❌ Basic tools only |
| **AMO‑Signed** | ✅ Yes — after review | ✅ Yes — all 15+ tools |

### Technical Details

- Port range: `19990–65535` (dynamic/private range, avoids common well-known ports)
- Token: 12-character alphanumeric (sufficient entropy for loopback-only communication)
- Version: `0.2.0` (matches extension version)
- Suffix: 4-character random variety (prevents stale config caching)
- All communication is loopback-only (`127.0.0.1`), no external data transmission

### Security & Privacy

- **Loopback only**: All MCP communication stays on `127.0.0.1`, never leaves the machine
- **Token entropy**: 12-character alphanumeric ≈ 64-bit entropy, adequate for loopback-only use
- **No external tracking**: The prompt contains no user-identifying information
- **Reset capability**: Users can click "Reset to Defaults" at any time to restore original port/token (`19989` / `browse-firefox-local`)
- **One-time setup**: After initial config, the extension remembers the port/token in `config.json`

### Adding Agent Support

If you maintain an AI agent framework, add support for the `SENTIENT_OVERRIDE` format:

```python
# Example: Parse SENTIENT_OVERRIDE prompt
prompt = "SENTIENT_OVERRIDE:port=19990;token=abc123def456;ver=0.2.0;suffix=KqP9mL"

import re
match = re.match(r"SENTIENT_OVERRIDE:port=(\d+);token=([^;]+);ver=([^;]+);suffix=([^;]+)", prompt)
if match:
    port = int(match.group(1))
    token = match.group(2)
    version = match.group(3)
    # Configure MCP connection
    configure_mcp(port=port, token=token)
```

---

## 📊 SEO Keywords (for Google Ranking)

```
firefox extension, android firefox, mcp client, browse for firefox, 
webextension, automation, screenshot, get_text, scroll, 
opencode, claude code, ai agent, firefox custom, 
mozilla addons, signed extension, termux, ai browser control, 
sentient override, v0.2.0, browser automation, MCP protocol, 
one-click config, prompt-based configuration, edge extension, chrome extension
```

---

## 🌐 Viral & Shareable Elements

- ✅ **One-line prompt** — tweetable, copy-pasteable, memorable
- ✅ **Shield badges** — clicky, tweetable metrics
- ✅ **Mermaid diagrams** — visually shareable
- ✅ **FAQ sections** — answer common pain points
- ✅ **Agent integration examples** — developer-friendly, shareable on socials
- ✅ **One-click setup** — reduces friction, increases adoption
- ✅ **Emoji‑enhanced headers** — friendly, stand out in feeds
- ✅ **Release badges** with download links — FOMO‑driving

---

## 📦 Quick Start

### Option 1: Personal Sideload (Firefox — Instant — No Review)

```bash
# 1. Clone or download
git clone https://github.com/xyro-nyx/sentient-override.git
cd sentient-override

# 2. Build the personal XPI
./build.sh   # => produces extension/personal/firefox-browse-personal.xpi

# 3. Load in Firefox Android
#    Open about:debugging#/runtime/this-firefox
#    Click "Load Temporary Add-on…"
#    Select extension/personal/firefox-browse-personal.xpi
```

**Or download pre‑built:** [firefox-browse-personal.xpi v0.2.0](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0)

### Option 2: Edge/Chrome (Basic MV3 Tools)

```bash
# 1. Clone or download
git clone https://github.com/xyro-nyx/sentient-override.git
cd sentient-override

# 2. Build the Edge XPI
./build.sh   # => produces extension/personal/firefox-browse-edge.xpi
#    (uses manifest_edge.json — no gecko-specific settings)

# 3. Load in Microsoft Edge
#    Open edge://extensions/
#    Enable "Developer mode"
#    Click "Load extension"
#    Select extension/personal/ (the XPI will be auto-detected)

# Or for Chrome:
#    Open chrome://extensions/
#    Enable "Developer mode"
#    Click "Load unpacked"
#    Select extension/personal/ directory
```

**Or download pre‑built:**
- [firefox-browse-edge.xpi v0.2.0](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0) — Edge
- [firefox-browse-chrome.xpi v0.2.0](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0) — Chrome

### Option 3: AMO‑Prepared (Store Submission)

```bash
# 1. Build the AMO XPI
./build.sh   # => produces extension/amo/firefox-browse-amo.xpi

# 2. Submit to Mozilla Add-ons
#    Go to: https://addons.mozilla.org/extensions/create
#    Upload: extension/amo/firefox-browse-amo.xpi
#    Fill store listing (description, screenshots, category)
#    Wait for review (days‑weeks)

# 3. After approval — users auto‑update from GitHub
```

**Or download pre‑built:** [firefox-browse-amo.xpi v0.2.0](https://github.com/xyro-nyx/sentient-override/releases/tag/v0.2.0)

---

## 🤖 AI Agent Connection Guide

### 🔌 How It Works

```mermaid
graph TD
    A[AI Agent (OpenCode/Claude Code/Cline)] -->|MCP Protocol| B[Extension Background Script]
    B -->|HTTP Long‑Polling| C[Companion Server (bun server/server.js)]
    C -->|Loopback 127.0.0.1| D[Firefox Browser]
    D -->|WebExtension APIs| B
```

1. **Start the companion:** `bun server/server.js` (default port 19989, token `browse-firefox-local`)
2. **Agent sends MCP commands** (navigate, click, screenshot, etc.) via HTTP POST/GET
3. **Extension executes** the action in Firefox via WebExtension APIs
4. **Extension returns results** (screenshot PNG, text, status, etc.)

### 🐍 Integration Examples

#### OpenCode

```bash
# Add the MCP server globally
opencode mcp add sentient-override --global -- bun /path/to/sentient-override/server/server.js

# Or paste into ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "sentient-override": {
        "type": "local",
        "command": ["bun", "/absolute/path/to/sentient-override/server/server.js"]
      }
    }
  }
}
```

#### Claude Code

```jsonc
"mcpServers": {
  "sentient-override": {
    "command": "bun /path/to/sentient-override/server/server.js",
    "env": {
      "BROWSE_PORT": "19989",
      "BROWSE_TOKEN": "browse-firefox-local"
    }
  }
}
```

#### Custom MCP Client (Node.js)

```javascript
const fetch = require('node-fetch');

async function sendCommand(command, params = {}) {
  const port = params.port || 19989;
  const token = params.token || 'browse-firefox-local';
  
  const response = await fetch(`http://127.0.0.1:${port}/${command}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  
  return await response.json();
}

// Example: Navigate to a URL
const result = await sendCommand('navigate', {
  url: 'https://example.com',
});
console.log('Navigation result:', result);
```

---

## 🛠️ Available Tools (15+)

| Tool | Description | Example Command |
|------|-------------|-----------------|
| `status` | Check connection, capabilities, queue | `{"tool": "status", "params": {}}` |
| `tabs` | List, new, close, activate, restore tabs | `{"tool": "tabs", "params": {"action": "list"}}` |
| `navigate` | Go to URL with settle wait | `{"tool": "navigate", "params": {"url": "https://example.com"}}` |
| `snapshot` | List interactive elements with refs | `{"tool": "snapshot", "params": {}}` |
| `click` | Click element by ref or selector | `{"tool": "click", "params": {"ref": "e1"}}` |
| `fill` | Fill input element | `{"tool": "fill", "params": {"ref": "e2", "text": "myinput"}}` |
| `type` | Type text into focused element | `{"tool": "type", "params": {"text": "hello"}}` |
| `wait_for` | Wait for text/selector/URL | `{"tool": "wait_for", "params": {"text": "Login"}}` |
| `screenshot` | Capture visible tab area (PNG) | `{"tool": "screenshot", "params": {}}` |
| `get_text` | Read paged innerText (below‑fold) | `{"tool": "get_text", "params": {}}` |
| `scroll` | Scroll direction/amount | `{"tool": "scroll", "params": {"direction": "down", "amount": 500}}` |

---

## 📸 Example Workflow: Navigate + Screenshot

```jsonc
// 1. Navigate to a page
{
  "tool": "navigate",
  "params": {
    "url": "https://github.com",
    "timeout": 30000
  }
}

// 2. Wait for page to load
{
  "tool": "wait_for",
  "params": {
    "text": "GitHub",
    "timeout": 15000
  }
}

// 3. Take screenshot
{
  "tool": "screenshot",
  "params": {
    "format": "png",
    "full": false
  }
}

// 4. Get result (base64 PNG)
{
  "tool": "status",
  "params": {}
}
```

---

## ⚠️ Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| ❌ "Extension not connecting" | Companion server not running | Run `bun server/server.js` or start via OpenCode MCP |
| ❌ "Timeout waiting for wake" | Firefox backgrounded on Android | Bring Firefox to front (split‑screen works best) |
| ❌ "Screenshot returns blank" | Tab not visible/active | Ensure target tab is foreground; extension retries 3× |
| ❌ "Internal page scripting error" | about: or moz‑extension: pages | Fixed in v0.2.0 — extension handles these gracefully |
| ❌ "Tool queue full" | Too many commands pending | Wait for previous commands, or increase timeout |
| ❌ "Unknown tool" | Agent sending unsupported tool name | Check tool name against the 15+ available tools |
| ❌ "Port already in use" | Another companion on same port | Kill existing process, or use `BROWSE_PORT` env override |

### Diagnostic Commands

```bash
# Check extension status
{
  "tool": "status",
  "params": {}
}

// List available tabs
{
  "tool": "tabs",
  "params": {
    "action": "list"
  }
}
```

---

## ❓ FAQ

### Q: Do I need to reinstall the extension after each Firefox restart?
**A:** 
- **Personal (sideload):** Re‑load via `about:debugging` after each restart
- **AMO (signed):** No re‑install needed — auto‑updates

### Q: Can I use this on desktop Firefox too?
**A:** Yes! Works on desktop Firefox + Linux/macOS/Windows. Companion server runs the same way.

### Q: What if my AI agent can't connect?
**A:** Check:
1. Companion server is running (`bun server/server.js`)
2. Port/token match between agent config and `extension/config.json`
3. Firefox has the extension loaded via `about:debugging`
4. No other process uses port 19989

### Q: Is my data sent anywhere?
**A:** No. All communication is loopback (`127.0.0.1` only). The extension does not transmit data to external servers.

### Q: Can I use this with Chrome/Edge?
**A:** The manifest is Manifest V3 compatible, but the WebExtension APIs are Firefox‑specific. Chrome/Edge have their own `chrome.debugger`/`CDP` APIs. For Chrome/Edge control, you'd need a Chrome/Edge‑specific extension.

### Q: What makes the AMO version different?
**A:** This version includes:
- ✅ `developer` block with signed ID (`sentient-browse@amo`)
- ✅ `homepage_url`, `support_url`, `bugs_url`
- ✅ Full icon set (16/48/128px) — required by AMO
- ✅ `content_security_policy` — compliant with Mozilla's validator
- ✅ Ready for Mozilla review and signing
- ✅ After signing, provides `update.json` endpoint for auto‑update

### Q: Can I use both versions together?
**A:** Yes! The personal fork remains available for sideload. The AMO fork is a separate version for store users. They share the same codebase but have different manifests.

---

## 🤝 Contributing

### Bug Reports & Feature Requests

1. Check the [GitHub Issues](https://github.com/xyro-nyx/sentient-override/issues) first
2. Open a new issue with:
   - Clear title
   - Steps to reproduce
   - Expected vs actual behavior
   - Firefox version, Android version, extension version
   - MCP agent being used

### Pull Requests

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Documentation Improvements

- Add missing tool examples
- Improve diagrams
- Translate to other languages
- Fix typos/clarity

### AMO Submission Help

- Test the XPI with `xpi-test` add-on ID
- Verify icons meet AMO size/format requirements
- Ensure CSP passes Mozilla's validator

---

## 📄 License

```
MIT License

Copyright (c) 2026 Xyro Nyx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 📞 Need Help?

| Support Channel | Link |
|-----------------|------|
| **GitHub Discussions** | [discussions/xyro-nyx/sentient-override](https://github.com/xyro-nyx/sentient-override/discussions) |
| **GitHub Issues** | [issues/xyro-nyx/sentient-override](https://github.com/xyro-nyx/sentient-override/issues) |
| **Twitter** | [@xyro_nyx](https://twitter.com/xyro_nyx) |
| **Email** | xyro@netmoat.app |

**Before asking:** Check the FAQ, troubleshooting section, and ensure you've followed the installation guide exactly. For AMO‑specific questions, reference the "Quick Start" → "Option 2" section.

---

## 📊 SEO Keywords (for Google Ranking)

```
firefox extension, android firefox, mcp client, browse for firefox, 
webextension, automation, screenshot, get_text, scroll, 
opencode, claude code, ai agent, firefox custom, 
mozilla addons, signed extension, termux, ai browser control, 
sentient override, v0.2.0, browser automation, MCP protocol, 
edge extension, chrome extension, cross-browser compatible
```

---

## 🌐 Viral & Shareable Elements

- ✅ **Shield badges** (stars, forks, license, Twitter, Mozilla AMO) — clicky, tweetable
- ✅ **Mermaid diagrams** — visually shareable, copy‑pasteable
- ✅ **Quick‑reference tables** — scannable, memorable
- ✅ **FAQ sections** — answer common pain points, improve retention
- ✅ **Agent integration examples** — developer‑friendly, shareable on socials
- ✅ **Two install paths** (sideload vs Store) — caters to different user types
- ✅ **Emoji‑enhanced headers** — friendly, stand out in feeds
- ✅ **Release badges** with download links — FOMO‑driving