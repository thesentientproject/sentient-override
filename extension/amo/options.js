(async () => {
  const response = await fetch(browser.runtime.getURL("config.json"));
  const baked = await response.json();

  const portInput = document.getElementById("port");
  const tokenInput = document.getElementById("token");
  const saved = document.getElementById("saved");
  const promptDisplay = document.getElementById("prompt-display");
  const copyPrompt = document.getElementById("copy-prompt");
  const copyStatus = document.getElementById("copy-status");

  // Load stored port/token or use baked defaults
  const stored = await browser.storage.local.get({ port: baked.port, token: baked.token });
  portInput.value = String(stored.port);
  tokenInput.value = String(stored.token);

  // --- Config prompt generation ---
  function generateConfigPrompt() {
    const port = Number(portInput.value) || 19989;
    const token = tokenInput.value.trim() || "browse-firefox-local";
    const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `SENTIENT_OVERRIDE:port=${port};token=${token};ver=0.2.0;suffix=${suffix}`;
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
      // Fallback: document.execCommand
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
    displayConfigPrompt();
    saved.textContent = "Reset to defaults";
    saved.style.color = "var(--ok)";
    setTimeout(() => { saved.textContent = ""; }, 2500);
  });

  // Initial display
  displayConfigPrompt();

  // --- Save button ---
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

  // --- Test connection ---
  document.getElementById("test").addEventListener("click", async () => {
    const out = document.getElementById("test-result");
    const port = Number(portInput.value);
    out.textContent = "Checking companion…";
    out.style.color = "";
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      const health = await res.json();
      out.textContent = health.extensionConnected
        ? `Companion OK — extension connected (${health.extension?.version || "?"}, queued: ${health.queued ?? 0}).`
        : `Companion OK on port ${port}, but no extension is polling yet (version: ${health.extension?.version || "?"}). Open a tab or tap this extension's icon to wake it.`;
      out.style.color = health.extensionConnected ? "var(--ok)" : "var(--err)";
    } catch {
      out.textContent = `Nothing answering on 127.0.0.1:${port} — start the companion (bun server/server.js) or fix the port.`;
      out.style.color = "var(--err)";
    }
  });
})();