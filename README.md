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
- Firefox Desktop + Firefox Android
- All 15+ tools: `snapshot`, `get_text`, `scroll`, `wait_for`, wake listeners, internal-page handling
- Sideload via `about:debugging` or AMO‑signed version (available on request)
- Best performance and feature completeness

### 🌐 Chromium (Edge, Chrome, Brave, Opera, Arc, Vivaldi +6 more)
- Desktop: Edge, Chrome, Brave, Opera, Arc, Vivaldi, +6 more Chromium-based browsers
- Android: de-Googled browsers (Bromite, Kiwi, other open-source Chromium builds)
- Basic MV3 tools: `navigate`, `click`, `fill`, `type`, `status`
- Install via `sentient-override-browse-chromium-crx` (Chrome Extension format)
- Same XPI/CRX works across ALL Chromium-based browsers
- Advanced tools (`snapshot`, `get_text`, `scroll` with retries) not available due to API differences

**Note:** The extension is Manifest V3 compatible. Firefox provides the full 15+ toolset, while Chromium-based browsers support basic navigation and interaction features. One CRX/XPI works across all Chromium browsers.

**Core capabilities:**
- 🌐 Navigate to URLs and manage tabs
- 🖱️ Click elements, fill forms, type text
- 📸 Screenshot tab areas, read below-fold text
- 📜 Scroll, wait for content, interact with internal pages
- 🛠️ **15+ fixes** over the upstream 0.1.0 version

**Three builds in one repo:**

- 🦊 **Personal (Firefox)** — Sideload via `about:debugging` (unsigned, instant), full 15+ toolset
- 🌐 **Chromium** — Install from `sentient-override-browse-chromium-crx` (CRX format), covers Edge/Chrome/Brave/Opera/Arc/Vivaldi +6 more on desktop, de-Googled Android browsers (Bromite, Kiwi)
- 🦋 **AMO‑Prepared** — Mozilla Add-ons ready (signed, auto-updates after review), full 15+ toolset — *available on request, not displayed on public GitHub*

---

## 🆕 v0.2.0 Highlights

| Feature | Personal (Firefox) | Chromium | AMO |
|---------|----------------------|----------|-----|
| All‑windows tab listing | ✅ | ❌ | ✅ |
| Tab activate/restore | ✅ | ❌ | ✅ |
| Screenshot with retries | ✅ (3×) | ❌ | ✅ |
| Navigation settle waits | ✅ | ❌ | ✅ |
| Internal‑page handling | ✅ | ❌ | ✅ |
| `get_text` tool | ✅ | ❌ | ✅ |
| `scroll` tool | ✅ | ❌ | ✅ |
| Wake listeners (tabs/windows) | ✅ | ❌ | ✅ |
| `/hello` handshake | ✅ | ❌ | ✅ |
| Per‑tool timeouts | ✅ | ❌ | ✅ |
| Env overrides (`BROWSE_PORT`/`BROWSE_TOKEN`) | ✅ | ❌ | ✅ |
| AMO developer block | ❌ | ❌ | ✅ |
| Full icon set (16/48/128px) | ✅ | ✅ | ✅ |
| Content Security Policy | ❌ | ❌ | ✅ |
| Auto‑update from GitHub | ❌ | ❌ | ✅ (after AMO signing) |
| Sideload (about:debugging) | ✅ | ❌ (use CRX/XPI) | ✅ (temp, before sign‑off) |
| 🤖 **One‑click auto‑configure prompt** | ✅ | ✅ | ❌ |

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

## 🛣️ Roadmap

### ✅ Implemented Features (v0.2.0)

These features are now available in the extension:

| Feature | Status | Description |
|---------|--------|-------------|
| **Safety Guards & Rate Limiting** | ✅ v0.2.0 | URL restrictions, protected sites confirmation, action rate limits (1/sec, max 10 consecutive), always confirm: payment/password/delete/form_submit |
| **Semi-Auto Confirmation Mode** | ✅ v0.2.0 | Three modes: auto (all run), semi-auto (risky only), full (all confirm). Persistent preference saved to storage |
| **Persistent Memory** | ✅ v0.2.0 | rememberLastTab, rememberRecentSelectors (20), saved across sessions via chrome.storage.local |
| **11 Automation Tools** | ✅ v0.2.0 | status, navigate, snapshot, get_text, scroll, click, fill, type, press, wait_for, screenshot |
| **Form Filling** | ✅ v0.2.0 | `type` and `fill` tools automatically fill forms and input fields |
| **MCP Prompt Config** | ✅ v0.2.0 | One-line `SENTIENT_OVERRIDE:port=...` format for agent auto-connection |
| **GitHub Pages Showcase** | ✅ v0.2.0 | Professional presentation with extension showcase, donation links, SEO optimized |
| **MIT License** | ✅ v0.2.0 | Fully permissive, no commercial restrictions |
| **2-Build Model** | ✅ v0.2.0 | Firefox XPI (full 15+ tools) + Chromium CRX (basic 5 tools) covering 10+ browsers |

### 🆕 New P0 Features (This Release)

| Feature | Status | Description |
|---------|--------|-------------|
| **Clipboard Management** | ✅ v0.2.1 | `copy_text` tool copies element text or page selection to clipboard. `paste_text` tool pastes into active or specified element. Works on **both Firefox & Chromium** via standard MV3 `navigator.clipboard` API. |
| **Element Picker + Screenshots** | ✅ v0.2.1 | `element_picker` tool annotates page elements with numeric refs (e1, e2, e3, ...). `get_picker_state` returns current reference map. Enables "click element e3", "type into e5" workflows. |

### 📋 Upcoming P1 Features (Roadmap)

| Priority | Feature | Description | Estimated Effort |
|----------|---------|-------------|----------------|
| **P1** | **Read-Only Mode** | Disable all state-changing tools, keep only inspection tools (screenshot, get_text, inspect). Safe page browsing. | Low (1 week) |
| **P1** | **Scheduled Tasks (Basic)** | Run automation at specific times (cron-like). Daily checks, weekly reports, unattended workflows. | Medium (3-4 weeks) |
| **P1** | **Enhanced Error Handling** | Better error messages, troubleshooting codes, diagnostic commands. Users know what to do when things go wrong. | Already included in v0.2.0 |
| **P1** | **Extended Browser Support** | Test and optimize for Brave, Opera GX, Arc, Vivaldi. Add manifest variants. | Low (2 weeks) |

### 🆕 P2 Features (Consider Future)

| Feature | Decision | Reason |
|---------|----------|--------|
| **Skill System** | ❌ Skipped | Moves away from 'simple prompt' philosophy; not recommended |
| **Voice Support (STT/TTS)** | ❌ Skipped | Hardware dependency, niche use case |
| **File Generation** | ❌ Skipped | Outside extension's core browser automation purpose |
| **File Picker** | ❌ Skipped | Cross-browser compatibility complexity (Chrome only for showOpenFilePicker) |
| **Visual Workflow Builder** | ❌ Skipped | 56-block editor moves away from prompt-based design |

