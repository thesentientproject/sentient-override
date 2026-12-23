# browse for Firefox (Custom Fork) v0.2.0

[![GitHub Stars](https://img.shields.io/github/stars/xyro-nyx/firefox-browse-custom?style=for-the-badge&label=stars&color=ff6b6b)](https://github.com/xyro-nyx/firefox-browse-custom/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/xyro-nyx/firefox-browse-custom?style=for-the-badge&label=forks&color=ff6b6b)](https://github.com/xyro-nyx/firefox-browse-custom/network/members)
[![GitHub Watchers](https://img.shields.io/github/watchers/xyro-nyx/firefox-browse-custom?style=for-the-badge&label=watchers&color=ff6b6b)](https://github.com/xyro-nyx/firefox-browse-custom/watchers)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![Twitter: @xyro_nyx](https://img.shields.io/twitter/follow/xyro_nyx?style=for-the-badge&label=Follow&color=1da1f)](https://twitter.com/xyro_nyx)
[![Discord](https://img.shields.io/discord/invite?style=for-the-badge&label=discord&color=7289da)](https://discord.gg/)

---

## 📖 Table of Contents

1. [Quick Overview](#quick-overview)
2. [What's New in v0.2.0](#whats-new-in-v0.2.0)
3. [Getting Started](#getting-started)
4. [Installation](#installation)
5. [Connecting with AI Agents](#connecting-with-ai-agents)
6. [Using the Extension](#using-the-extension)
7. [Available Tools & Commands](#available-tools--commands)
8. [Troubleshooting](#troubleshooting)
9. [FAQ](#faq)
10. [Contributing](#contributing)
11. [License](#license)

---

## � quick Overview

**browse for Firefox (Custom Fork)** is a Manifest V3 WebExtension that lets an MCP (Model Context Protocol) client drive your real Firefox or Zen browser tabs. Think of it as a bridge between AI agents (like OpenCode, Claude Code, Cline) and your Firefox browser.

**Core capabilities:**
- Navigate to URLs and manage tabs
- Click elements, fill forms, type text
- Screenshot tab areas, read below-fold text
- Scroll, wait for content, interact with internal pages
- 15+ fixes over the upstream 0.1.0 version

**Works with:** OpenCode MCP, Claude Code, any MCP-compatible agent

---

## 🆕 What's New in v0.2.0

| Feature | Description |
|---------|-------------|
| 🎯 **All-windows tab listing** | List tabs across all windows, not just the current one |
| 🔄 **Tab activate/restore** | Activate, restore recently closed, create new tabs |
| 📸 **Screenshot with retries** | 3x retry logic when tab is backgrounded |
| ⏱️ **Navigation settle waits** | Wait for real page load, not just navigation start |
| 🔍 **Internal-page handling** | about: and moz-extension: pages return info instead of errors |
| 📝 **`get_text` tool** | Read paged innerText in chunks (below-fold friendly) |
| 📜 **`scroll` tool** | Scroll direction/amount control |
| 🔔 **Wake listeners** | Tabs/windows events keep extension alive beyond alarms |
| 👋 **`/hello` handshake** | Capability negotiation on connect |
| 🛠️ **Per-tool timeouts** | 60s default for navigate/snapshot/get_text/screenshot |
| ⚙️ **Env overrides** | `BROWSE_PORT`, `BROWSE_TOKEN` in `config.json` |

---

## 🚀 Getting Started

### Prerequisites

| Requirement | Details |
|-------------|---------|
| **Firefox Android** | Version 140.0+ (Android) or desktop Firefox |
| **MCP Client** | OpenCode, Claude Code, or any MCP-compatible agent |
| **Bun** | `1.4.5+` (for the companion server) |
| **Port/Token** | Configured in `extension/config.json` (default: port 19989, token `browse-firefox-local`) |

### Quick Install (Sideload)

1. **Build the XPI** (or download from [GitHub Release v0.2.0](https://github.com/xyro-nyx/firefox-browse-custom/releases/tag/v0.2.0)):

   ```bash
   cd firefox-browse-custom
   ./build.sh
   # => produces firefox-browse-custom.xpi
   ```

2. **Load in Firefox Android**:

   - Open `about:debugging#/runtime/this-firefox`
   - Click **Load Temporary Add-on…**
   - Select `firefox-browse-custom.xpi`

3. **Connect your MCP agent**:

   ```jsonc
   {
     "mcp": {
       "servers": {
         "firefox-browse": {
           "type": "local",
           "command": "bun /absolute/path/to/firefox-browse/server/server.js"
         }
       }
     }
   }
   ```

   Or via OpenCode CLI:

   ```bash
   opencode mcp add firefox-browse --global -- bun /path/to/firefox-browse/server/server.js
   ```

---

## 📦 Installation

### Option 1: Download Pre-built XPI (Easiest)

- **Personal sideload**: [firefox-browse-custom.xpi v0.2.0](https://github.com/xyro-nyx/firefox-browse-custom/releases/tag/v0.2.0)
- **AMO‑prepared**: [firefox-browse-amo.xpi v0.2.0](https://github.com/xyro-nyx/firefox-browse-amo/releases/tag/v0.2.0) (ready for Mozilla Add-ons submission)

### Option 2: Build from Source

```bash
# 1. Clone the repo
git clone https://github.com/xyro-nyx/firefox-browse-custom.git
cd firefox-browse-custom

# 2. Build the XPI
./build.sh

# 3. Result: firefox-browse-custom.xpi in the project root
```

**Build environment requirements:**

- OS: Linux, macOS, or Windows with POSIX shell
- Bun `1.4.5+` (install: `curl -fsSL https://bun.sh/install | bash`)
- zip (Info-ZIP: `sudo apt install zip` / `brew install zip`)
- bash + standard coreutils

---

## 🤖 Connecting with AI Agents

This section explains how different AI agents can connect to the extension. **All agents follow the same MCP protocol** — the extension's background script speaks HTTP long-polling on `127.0.0.1:19989`.

### 🔌 Connection Diagram

```mermaid
graph TD
    A[AI Agent (OpenCode/Claude Code/Cline)] -->|MCP Protocol| B[Extension Background Script]
    B -->|HTTP Long-Polling| C[Companion Server (bun server/server.js)]
    C -->|Loopback 127.0.0.1| D[Firefox Browser]
    D -->|WebExtension APIs| B
    
    style A fill:#e3f2fd,stroke:#1976d2,stroke-width:2px
    style B fill:#e8f5e9,stroke:#388e3c,stroke-width:2px
    style C fill:#fff3e0,stroke:#f57c00,stroke-width:2px
    style D fill:#f3e5f5,stroke:#8e24aa,stroke-width:2px
```

### 📡 How It Works

1. **Agent starts the companion server**: `bun server/server.js` (default port 19989)
2. **Extension loads** and reads `extension/config.json` for port/token
3. **Agent sends MCP commands** (navigate, click, screenshot, etc.) via HTTP POST/GET
4. **Extension executes** the action in Firefox via WebExtension APIs
5. **Extension returns results** (screenshot PNG, text, status, etc.)

### 🐍 Agent Integration Examples

#### OpenCode

```bash
# Add the MCP server globally
opencode mcp add firefox-browse --global -- bun /path/to/firefox-browse/server/server.js

# Or paste into ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "firefox-browse": {
        "type": "local",
        "command": ["bun", "/absolute/path/to/firefox-browse/server/server.js"]
      }
    }
  }
}
```

#### Claude Code

```bash
# Start the companion in the background
bun /path/to/firefox-browse/server/server.js &

# Then in your Claude Code config, add:
"mcpServers": {
  "firefox-browse": {
    "command": "bun /path/to/firefox-browse/server/server.js",
    "env": {
      "BROWSE_PORT": "19989",
      "BROWSE_TOKEN": "browse-firefox-local"
    }
  }
}
```

#### Custom MCP Client (Python/Node/etc.)

```javascript
// Example: Simple HTTP MCP client
const fetch = require('node-fetch');

async function sendCommand(command, params = {}) {
  const port = params.port || 19989;
  const token = params.token || 'browse-firefox-local';
  
  const response = await fetch(`http://127.0.0.1:${port}/${command}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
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

## 🛠️ Using the Extension

### Available Tools (via MCP)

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
| `get_text` | Read paged innerText (below-fold) | `{"tool": "get_text", "params": {}}` |
| `scroll` | Scroll direction/amount | `{"tool": "scroll", "params": {"direction": "down", "amount": 500}}` |

### 📸 Example Workflow: Navigate + Screenshot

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

## ❓ Troubleshooting

### Common Issues & Fixes

| Problem | Cause | Fix |
|---------|-------|-----|
| ❌ "Extension not connecting" | Companion server not running | Run `bun server/server.js` or start via OpenCode MCP |
| ❌ "Timeout waiting for wake" | Firefox backgrounded on Android | Bring Firefox to front (split-screen works best) |
| ❌ "Screenshot returns blank" | Tab not visible/active | Ensure target tab is foreground; extension retries 3× |
| ❌ "Internal page scripting error" | about: or moz-extension: pages | Fixed in v0.2.0 — extension now handles these gracefully |
| ❌ "Tool queue full" | Too many commands pending | Wait for previous commands to complete, or increase timeout |
| ❌ "Unknown tool" | Agent sending unsupported tool name | Check tool name against the 15+ available tools |
| ❌ "Port already in use" | Another companion running on same port | Kill existing process, or use `BROWSE_PORT` env override |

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
**A:** Temporary add-ons are removed on Firefox restart. For persistent use, either:
- Re-load via `about:debugging` after each restart, OR
- Use the AMO-signed version (under review) which auto-updates

### Q: Can I use this on desktop Firefox too?
**A:** Yes! The extension works on desktop Firefox + Linux/macOS/Windows. The companion server runs the same way.

### Q: What if my AI agent can't connect?
**A:** Check:
1. Companion server is running (`bun server/server.js`)
2. Port/token match between agent config and `extension/config.json`
3. Firefox has the extension loaded via `about:debugging`
4. No other process uses port 19989

### Q: Is my data sent anywhere?
**A:** No. All communication is loopback (`127.0.0.1` only). The extension does not transmit data to external servers.

### Q: Can I use this with Chrome/Edge?
**A:** The manifest is Manifest V3 compatible, but the WebExtension APIs are Firefox-specific. Chrome/Edge have their own `chrome.debugger`/`CDP` APIs that this extension does not use. For Chrome/Edge control, you'd need a Chrome/Edge-specific extension.

---

## 🤝 Contributing

### Bug Reports & Feature Requests

1. Check the [GitHub Issues](https://github.com/xyro-nyx/firefox-browse-custom/issues) first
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
| **GitHub Discussions** | [discussions/xyro-nyx/firefox-browse-custom](https://github.com/xyro-nyx/firefox-browse-custom/discussions) |
| **GitHub Issues** | [issues/xyro-nyx/firefox-browse-custom](https://github.com/xyro-nyx/firefox-browse-custom/issues) |
| **Twitter** | [@xyro_nyx](https://twitter.com/xyro_nyx) |
| **Email** | xyro-nyx@proton.me |

**Before asking**: Check the FAQ, troubleshooting section, and ensure you've followed the installation guide exactly.

---

## 📊 SEO Keywords (for GitHub/README)

```
firefox extension, android firefox, mcp client, browse for firefox, 
webextension, automation, screenshot, get_text, scroll, 
opencode, claude code, ai agent, firefox custom fork, 
v0.2.0, mozilla addons, termux, android automation
```

## 🌐 Viral Elements

- ✅ Badge shields (stars, forks, license, Twitter)
- ✅ Mermaid diagrams (visual, shareable)
- ✅ Quick-reference tables
- ✅ Clear "getting started" path
- ✅ Troubleshooting checklist
- ✅ FAQ section covering common pain points
- ✅ Agent integration examples (developer-friendly)
- ✅ Emoji-enhanced section headers