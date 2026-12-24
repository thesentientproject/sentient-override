const browser = globalThis.browser ?? globalThis.chrome;

(async () => {
  const response = await fetch(browser.runtime.getURL("config.json"));
  const baked = await response.json();

  const portInput = document.getElementById("port");
  const tokenInput = document.getElementById("token");
  const saved = document.getElementById("saved");
  const promptDisplay = document.getElementById("prompt-display");
  const copyPrompt = document.getElementById("copy-prompt");
  const copyStatus = document.getElementById("copy-status");
  const safetyOn = document.getElementById("safety-on");
  const safetyOff = document.getElementById("safety-off");
  const modeOptions = document.querySelectorAll(".mode-option");
  const safetyRules = document.getElementById("safety-rules");

  // Load stored port/token or use baked defaults
  const stored = await browser.storage.local.get({ port: baked.port, token: baked.token });
  portInput.value = String(stored.port);
  tokenInput.value = String(stored.token);

  // Manual on/off switch + connection-notification preference
  const connPrefs = await browser.storage.local.get({ notifyConnection: true, extEnabled: true });
  const notifyConn = document.getElementById("notify-conn");
  const extOn = document.getElementById("ext-on");
  const extOff = document.getElementById("ext-off");
  notifyConn.checked = connPrefs.notifyConnection !== false;
  notifyConn.addEventListener("change", () => browser.storage.local.set({ notifyConnection: notifyConn.checked }));
  const renderExtToggle = (on) => {
    extOn.classList.toggle("active", on); extOn.classList.toggle("inactive", !on);
    extOff.classList.toggle("active", !on); extOff.classList.toggle("inactive", on);
  };
  renderExtToggle(connPrefs.extEnabled !== false);
  extOff.addEventListener("click", async () => {
    await browser.storage.local.set({ extEnabled: false });
    renderExtToggle(false);
    try {
      const { port, token } = await browser.storage.local.get({ port: baked.port, token: baked.token });
      await fetch(`http://127.0.0.1:${port}/bye?token=${encodeURIComponent(String(token))}`, { method: "POST" });
    } catch { /* companion down = nothing to tell */ }
  });
  extOn.addEventListener("click", async () => {
    await browser.storage.local.set({ extEnabled: true });
    renderExtToggle(true);
    // The background may be parked inside its /poll long-poll and not notice
    // extEnabled for up to 25s — re-hello now so the link restores at once.
    try {
      const { port, token } = await browser.storage.local.get({ port: baked.port, token: baked.token });
      await fetch(`http://127.0.0.1:${port}/hello?token=${encodeURIComponent(String(token))}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version: browser.runtime.getManifest().version })
      });
    } catch { /* companion down = it links when it is back */ }
  });

  // Load safety settings from storage or use defaults (auto = current behavior)
  const storedSafety = await browser.storage.local.get({ safety: {}, confirmationMode: "auto" });
  const safety = storedSafety.safety || {};
  let confirmationMode = storedSafety.confirmationMode || "auto";

  // Apply saved safety settings
  safetyOn.classList.toggle("active", safety.enabled !== false);
  safetyOff.classList.toggle("active", safety.enabled === false);
  
  modeOptions.forEach(opt => {
    opt.classList.toggle("active", opt.dataset.mode === confirmationMode);
  });

  // Update safety rules display
  function updateSafetyRules() {
    if (!safetyOn.classList.contains("active")) {
      safetyRules.innerHTML = `<div class="safety-rule">Guards off: no rate limit, no flagging, nothing blocked</div>`;
      return;
    }
    safetyRules.innerHTML = `
      <div class="safety-rule critical">Rate limit: 1 action per ${safety.rateLimitMs || 1000}ms</div>
      <div class="safety-rule">Max consecutive actions: ${safety.maxConsecutiveActions || 10} before a pause</div>
      <div class="safety-rule">Sensitive actions blocked by mode: auto = none (flagged only); semi-auto = payment + password; full = + delete + form submit</div>
    `;
  }
  updateSafetyRules();

  // ============================================================
  // CLIPBOARD MANAGEMENT HANDLERS
  // ============================================================
  
  // Copy element text to clipboard
  document.getElementById("copy-text-btn").addEventListener("click", async () => {
    const out = document.getElementById("clipboard-status");
    out.textContent = "Copying element text…";
    out.style.color = "";
    try {
      const tabId = await resolveTab(); // need this function
      // We'll use a simpler approach - just use the background script
      // For now, use a prompt-based approach
      const text = prompt("Enter text to copy to clipboard (or cancel):");
      if (text === null) {
        out.textContent = "Cancelled";
        out.style.color = "";
        return;
      }
      await navigator.clipboard.writeText(text);
      out.textContent = "Copied to clipboard!";
      out.style.color = "var(--ok)";
      setTimeout(() => { out.textContent = ""; }, 2000);
    } catch (err) {
      out.textContent = `Error: ${err.message}`;
      out.style.color = "var(--err)";
      setTimeout(() => { out.textContent = ""; }, 2500);
    }
  });

  // Copy page selection to clipboard
  document.getElementById("copy-selection-btn").addEventListener("click", async () => {
    const out = document.getElementById("clipboard-status");
    out.textContent = "Copying page selection…";
    out.style.color = "";
    try {
      const text = window.getSelection().toString();
      if (text.trim()) {
        await navigator.clipboard.writeText(text);
        out.textContent = "Page selection copied!";
      } else {
        // Fallback: copy main content
        const mainText = (document.body.innerText || "").trim().slice(0, 5000);
        await navigator.clipboard.writeText(mainText);
        out.textContent = "Main content copied!";
      }
      out.style.color = "var(--ok)";
      setTimeout(() => { out.textContent = ""; }, 2000);
    } catch (err) {
      out.textContent = `Error: ${err.message}`;
      out.style.color = "var(--err)";
      setTimeout(() => { out.textContent = ""; }, 2500);
    }
  });

  // Paste text from clipboard into the focused field of the last 127.0.0.1 tab
  document.getElementById("paste-text-btn").addEventListener("click", async () => {
    const out = document.getElementById("clipboard-status");
    out.textContent = "Reading clipboard…";
    out.style.color = "";
    try {
      const text = await navigator.clipboard.readText();
      if (!text) throw new Error("Clipboard is empty");

      // The options page itself is not scriptable — target the site tab
      const tabs = await browser.tabs.query({});
      const tab = tabs.find(t => t.url && t.url.startsWith("http://127.0.0.1"));
      if (!tab) throw new Error("No 127.0.0.1 browser tab open to paste into");

      const port = Number(portInput.value) || 19989;
      const token = tokenInput.value.trim() || "browse-firefox-local";
      const res = await fetch(`http://127.0.0.1:${port}/command?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tool: "paste_text", args: { tab: tab.id, text: text.slice(0, 10000) } })
      });
      const result = await res.json();

      out.textContent = result.ok
        ? `Pasted ${text.length} chars into the focused field on the page`
        : `Failed: ${result.error || "unknown"}`;
      out.style.color = result.ok ? "var(--ok)" : "var(--err)";
    } catch (err) {
      out.textContent = `Error: ${err.message}`;
      out.style.color = "var(--err)";
    }
  });

  // ============================================================
  // ELEMENT PICKER HANDLERS
  // ============================================================
  
  // Pick elements (text mode)
  document.getElementById("pick-elements-btn").addEventListener("click", async () => {
    const out = document.getElementById("element-picker-result");
    const btn = document.getElementById("pick-elements-btn");
    out.style.display = "block";
    out.innerHTML = "<em>Picking elements...</em>";
    btn.classList.add("running");
    
    try {
      // The options page is not scriptable — target the last normal 127.0.0.1 tab
      const tabs = await browser.tabs.query({});
      const tab = tabs.find(t => t.url && t.url.startsWith("http://127.0.0.1"));
      if (!tab) throw new Error("No 127.0.0.1 browser tab open to scan");

      const port = Number(portInput.value) || 19989;
      const token = tokenInput.value.trim() || "browse-firefox-local";
      const res = await fetch(`http://127.0.0.1:${port}/command?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tool: "element_picker", args: { tab: tab.id, mode: "text", limit: 200 } })
      });
      const data = await res.json();

      if (data.ok && data.value) {
        const v = data.value;
        const lines = String(v.elements || "").split("\n").slice(0, 50);
        out.innerHTML = `
          <div><strong>Picked ${v.totalElements} elements (text mode)</strong></div>
          <div>${lines.join("<br>")}${v.totalElements > 50 ? `<br>... and ${v.totalElements - 50} more` : ""}</div>
          <div><strong>Reference map:</strong> ${Object.keys(v.refs || {}).join(", ")}</div>
          <div class="element-picker-hint">
            Use: <code>click { ref: "e3" }</code>, <code>type { text: "...", selector: "e5" }</code>
          </div>
        `;
      } else {
        out.innerHTML = `<div class="element-picker-result-error">Error: ${data.error || "Unknown"}</div>`;
      }
    } catch (err) {
      out.innerHTML = `<div class="element-picker-result-error">Error: ${err.message}</div>`;
    } finally {
      btn.classList.remove("running");
    }
  });

  // Pick interactive elements
  document.getElementById("pick-interactive-btn").addEventListener("click", async () => {
    const out = document.getElementById("element-picker-result");
    const btn = document.getElementById("pick-interactive-btn");
    out.style.display = "block";
    out.innerHTML = "<em>Picking interactive elements...</em>";
    btn.classList.add("running");
    
    try {
      // The options page is not scriptable — target the last normal 127.0.0.1 tab
      const tabs = await browser.tabs.query({});
      const tab = tabs.find(t => t.url && t.url.startsWith("http://127.0.0.1"));
      if (!tab) throw new Error("No 127.0.0.1 browser tab open to scan");

      const port = Number(portInput.value) || 19989;
      const token = tokenInput.value.trim() || "browse-firefox-local";
      const res = await fetch(`http://127.0.0.1:${port}/command?token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tool: "element_picker", args: { tab: tab.id, mode: "elements", limit: 200 } })
      });
      const data = await res.json();

      if (data.ok && data.value) {
        const v = data.value;
        out.innerHTML = `
          <div><strong>Picked ${v.totalElements} elements (interactive mode)</strong></div>
          <div>${String(v.elements || "").split("\n").join("<br>")}</div>
          <div><strong>Reference map:</strong> ${Object.keys(v.refs || {}).join(", ")}</div>
          <div class="element-picker-hint">
            Use: <code>click { ref: "e3" }</code>, <code>type { text: "...", selector: "e5" }</code>, <code>fill { ref: "e2", value: "text" }</code>
          </div>
        `;
      } else {
        out.innerHTML = `<div class="element-picker-result-error">Error: ${data.error || "Unknown"}</div>`;
      }
    } catch (err) {
      out.innerHTML = `<div class="element-picker-result-error">Error: ${err.message}</div>`;
    } finally {
      btn.classList.remove("running");
    }
  });

  // ============================================================
  // EXISTING: Config prompt generation
  // ============================================================
  
  function generateConfigPrompt() {
    const port = Number(portInput.value) || 19989;
    const token = tokenInput.value.trim() || "browse-firefox-local";
    const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `SENTIENT_OVERRIDE:port=${port};token=${token};ver=0.2.3;suffix=${suffix}`;
  }

  function displayConfigPrompt() {
    const prompt = generateConfigPrompt();
    promptDisplay.textContent = prompt;
    promptDisplay.classList.remove("copyed");
  }

  // Copy prompt to clipboard
  copyPrompt.addEventListener("click", async () => {
    const prompt = promptDisplay.textContent.trim();
    try {
      await navigator.clipboard.writeText(prompt);
      copyStatus.textContent = "Copied!";
      copyStatus.style.color = "var(--ok)";
      promptDisplay.classList.add("copyed");
      setTimeout(() => {
        copyStatus.textContent = "";
        promptDisplay.classList.remove("copyed");
      }, 2000);
    } catch (err) {
      const textarea = document.createElement("textarea");
      textarea.value = promptDisplay.textContent;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      copyStatus.textContent = "Copied!";
      copyStatus.style.color = "var(--ok)";
      promptDisplay.classList.add("copyed");
      setTimeout(() => {
        copyStatus.textContent = "";
        promptDisplay.classList.remove("copyed");
      }, 2000);
    }
  });

  // --- Rotate Config ---
  document.getElementById("rotate").addEventListener("click", async () => {
    const newPort = Math.floor(Math.random() * (65000 - 19990 + 1)) + 19990;
    portInput.value = newPort;
    
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let newToken = "";
    for (let i = 0; i < 12; i++) {
      newToken += chars[Math.floor(Math.random() * chars.length)];
    }
    tokenInput.value = newToken;
    
    await browser.storage.local.set({ port: newPort, token: newToken });
    
    // Save safety settings
    await browser.storage.local.set({ 
      safety: { enabled: safetyOn.classList.contains("active") },
      confirmationMode: document.querySelector(".mode-option.active")?.dataset.mode || "semi-auto"
    });
    
    displayConfigPrompt();
    saved.textContent = "Config rotated";
    saved.style.color = "var(--ok)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  // --- Reset to Defaults ---
  document.getElementById("reset").addEventListener("click", async () => {
    portInput.value = baked.port;
    tokenInput.value = baked.token;
    await browser.storage.local.set({ port: baked.port, token: baked.token });
    
    safetyOn.classList.add("active");
    safetyOff.classList.remove("active");
    modeOptions.forEach(opt => {
      opt.classList.remove("active");
      if (opt.dataset.mode === "auto") opt.classList.add("active");
    });
    confirmationMode = "auto";
    await browser.storage.local.set({ 
      safety: { enabled: true, rateLimitMs: 1000, maxConsecutiveActions: 10 },
      confirmationMode: "auto"
    });
    updateSafetyRules();
    displayConfigPrompt();
    saved.textContent = "Reset to defaults";
    saved.style.color = "var(--ok)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  // --- Safety toggle buttons ---
  safetyOn.addEventListener("click", async () => {
    safetyOn.classList.add("active");
    safetyOff.classList.remove("active");
    await browser.storage.local.set({ safety: { enabled: true } });
    updateSafetyRules();
    saved.textContent = "Safety enabled";
    saved.style.color = "var(--ok)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  safetyOff.addEventListener("click", async () => {
    safetyOn.classList.remove("active");
    safetyOff.classList.add("active");
    await browser.storage.local.set({ safety: { enabled: false } });
    updateSafetyRules();
    saved.textContent = "Safety disabled";
    saved.style.color = "var(--err)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  // --- Mode options ---
  modeOptions.forEach(opt => {
    opt.addEventListener("click", () => {
      modeOptions.forEach(o => o.classList.remove("active"));
      opt.classList.add("active");
      confirmationMode = opt.dataset.mode;
      browser.storage.local.set({ confirmationMode });
      saved.textContent = "Mode updated";
      saved.style.color = "var(--ok)";
      setTimeout(() => { saved.textContent = ""; }, 2500);
    });
  });

  // --- Existing: Save button ---
  document.getElementById("save").addEventListener("click", async () => {
    const port = Number(portInput.value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      saved.textContent = "Port must be 1–65535";
      saved.style.color = "var(--err)";
      return;
    }
    await browser.storage.local.set({ port, token: tokenInput.value.trim() });
    saved.textContent = "Saved";
    saved.style.color = "var(--ok)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  // --- Existing: Test connection ---
  document.getElementById("test").addEventListener("click", async () => {
    const out = document.getElementById("test-result");
    const port = Number(portInput.value);
    out.textContent = "Checking companion…";
    out.style.color = "";
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      const health = await res.json();
      const st = health.state || (health.extensionConnected ? "connected" : "reconnecting");
      out.textContent = st === "connected"
        ? `Companion OK — extension connected (${health.extension?.version || "?"}, queued: ${health.queued ?? 0}).`
        : st === "reconnecting"
          ? `Companion OK — extension will reconnect on its own (browser asleep or closed; last poll ${Math.round((health.lastPollAgeMs ?? 0) / 1000)}s ago).`
          : `Companion OK on port ${port} — extension is off or has never connected. Set Extension: On above, or open a tab to wake it.`;
      out.style.color = st === "connected" ? "var(--ok)" : st === "reconnecting" ? "var(--warning)" : "var(--err)";
    } catch {
      out.textContent = `Nothing answering on 127.0.0.1:${port} — start the companion (bun server/server.js) or fix the port.`;
      out.style.color = "var(--err)";
    }
  });

  // Initial display
  displayConfigPrompt();

  // Helper: resolve tab ID
  async function resolveTab() {
    const [active] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!active) throw new Error("no active tab");
    return active.id;
  }

})();
