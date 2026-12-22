(async () => {
  const response = await fetch(browser.runtime.getURL("config.json"));
  const baked = await response.json();

  const portInput = document.getElementById("port");
  const tokenInput = document.getElementById("token");
  const saved = document.getElementById("saved");

  const stored = await browser.storage.local.get({ port: baked.port, token: baked.token });
  portInput.value = String(stored.port);
  tokenInput.value = String(stored.token);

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
})();
