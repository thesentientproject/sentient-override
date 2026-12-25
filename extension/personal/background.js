const browser = globalThis.browser ?? globalThis.chrome;

// Custom fork (v0.2.0) of "browse for Firefox".
// Fixes vs upstream 0.1.0: all-windows tab listing, tab activation/window
// focus before screenshots, navigation-settle waits, internal-page handling,
// text/scroll tools, extra wake listeners, and a /hello capability handshake
// so the companion can tell this build from the legacy 0.1.0 add-on.

const EXT_VERSION = "0.2.3";
const TOOL_NAMES = ["status", "tabs", "tabs.activate", "tabs.restore", "tabs.recent", "navigate", "snapshot", "get_text", "scroll", "click", "fill", "type", "press", "wait_for", "screenshot"];

// SAFETY GUARDS CONFIGURATION (defaults; the settings page can override the
// rate numbers via stored `safety`, and switch guards off entirely)
const SAFETY_CONFIG = {
  rateLimitMs: 1000,           // Minimum ms between actions
  maxConsecutiveActions: 10    // Max actions before the rate limit trips
};

// Sensitive-action categories (README: payment, password, delete, form_submit),
// detected over the whole tool call so every entry point is covered.
const SENSITIVE_PATTERNS = [
  ["payment", /\b(payment|checkout|purchase|billing|credit[- ]?card)\b/i],
  ["password", /\b(password|passwd|credential|secret)\b/i],
  ["delete", /\b(delete|remove|uninstall|purge)\b/i],
  ["form_submit", /\b(submit|sign[- ]?in|log[- ]?in)\b/i]
];
// What each confirmation mode refuses (auto refuses nothing).
const MODE_BLOCKS = {
  "semi-auto": ["payment", "password"],
  "full": ["payment", "password", "delete", "form_submit"]
};

// Track action count for rate limiting
let actionCount = 0;
let lastActionTime = 0;

function getActionType(tool, args) {
  const hay = `${tool} ${JSON.stringify(args || {})}`;
  for (const [type, re] of SENSITIVE_PATTERNS) if (re.test(hay)) return type;
  return "action";
}

// Current guards state, read fresh so the settings page applies at once.
async function safetyPrefs() {
  const { safety = {}, confirmationMode = "auto" } =
    await browser.storage.local.get({ safety: {}, confirmationMode: "auto" });
  return {
    guardsOn: safety.enabled !== false,
    mode: confirmationMode || "auto",
    cfg: {
      rateLimitMs: Number.isFinite(safety.rateLimitMs) ? safety.rateLimitMs : SAFETY_CONFIG.rateLimitMs,
      maxConsecutiveActions: Number.isFinite(safety.maxConsecutiveActions)
        ? safety.maxConsecutiveActions : SAFETY_CONFIG.maxConsecutiveActions
    }
  };
}

// Check rate limiting
function checkRateLimit(cfg) {
  const now = Date.now();
  const timeSinceLast = now - lastActionTime;
  
  if (timeSinceLast < cfg.rateLimitMs) {
    return false; // Too soon, wait more
  }
  
  // Reset counter if enough time passed
  if (timeSinceLast > cfg.rateLimitMs * 2) {
    actionCount = 0;
  }
  
  actionCount++;
  lastActionTime = now;
  
  if (actionCount >= cfg.maxConsecutiveActions) {
    return false; // Too many consecutive actions
  }
  
  return true;
}

async function safeRun(tool, args) {
  const { guardsOn, mode, cfg } = await safetyPrefs();
  const actionType = getActionType(tool, args);
  const sensitive = actionType !== "action";
  if (guardsOn) {
    if (!checkRateLimit(cfg)) {
      throw new Error(`Rate limit exceeded. Wait ${cfg.rateLimitMs}ms between actions. [tool=${tool} count=${actionCount}/${cfg.maxConsecutiveActions}]`);
    }
    const blocked = MODE_BLOCKS[mode] || [];
    if (sensitive && blocked.includes(actionType)) {
      throw new Error(`[safety=${mode} blocked] ${actionType} action refused — change mode in settings to run it`);
    }
    if (sensitive) console.log(`[SAFETY] ${tool} flagged as ${actionType} (mode=${mode})`, args);
  }
  const value = await pickerRun(tool, args);
  // Flag sensitive results so agents (and tests) can see it happened.
  if (guardsOn && sensitive && value && typeof value === "object" && !Array.isArray(value)) {
    return { ...value, flagged: actionType };
  }
  return value;
}

async function run(tool, args) {
  return await safeRun(tool, args);
}

// --- tab helpers --------------------------------------------------------------

function isScriptableUrl(url) {
  return /^(https?|file):/i.test(url || "");
}

async function getTab(tabId) {
  return browser.tabs.get(Number(tabId));
}

async function allTabs() {
  const byId = new Map();
  try {
    const wins = await browser.windows.getAll({ populate: true });
    for (const win of wins) {
      for (const tab of win.tabs || []) {
        byId.set(tab.id, { ...tab, windowType: win.type, windowFocused: win.focused });
      }
    }
  } catch { /* fall through to tabs.query */ }
  if (!byId.size) {
    for (const tab of await browser.tabs.query({})) byId.set(tab.id, tab);
  }
  return [...byId.values()];
}

async function focusTab(tab) {
  try { await browser.tabs.update(tab.id, { active: true }); } catch { /* ignore */ }
  try { await browser.windows.update(tab.windowId, { focused: true }); } catch { /* Android may reject */ }
}

async function createTab(url, active) {
  try {
    const win = await browser.windows.getLastFocused({ windowTypes: ["normal"] });
    if (win && typeof win.id === "number") {
      return browser.tabs.create({ url: url || "about:blank", active: Boolean(active), windowId: win.id });
    }
  } catch { /* fall back below */ }
  return browser.tabs.create({ url: url || "about:blank", active: Boolean(active) });
}

async function waitForLoad(tabId, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    try {
      last = await getTab(tabId);
      if (last.status === "complete") break;
    } catch { /* tab navigating/closed */ }
    await sleep(150);
  }
  return last;
}

async function waitForNavSettle(tabId, beforeUrl, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    try {
      last = await getTab(tabId);
      if (last.url !== beforeUrl && last.status !== "loading") break;
      if (last.url === beforeUrl && last.status === "complete") {
        // No navigation happened; give SPA a brief chance then stop early
        // after at least ~800ms of stability.
        if (timeoutMs - (deadline - Date.now()) > 800) break;
      }
    } catch { break; }
    await sleep(150);
  }
  return last;
}

function internalPageResult(tab, note) {
  return {
    tab: tab.id,
    url: tab.url,
    title: tab.title || "",
    lines: [`(internal page: ${tab.url} — content scripts cannot run here) ${note || ""}`.trim()],
  };
}

// --- injected page functions (serialized by scripting.executeScript) --------

function snapshotFn(limit, mode) {
  if (mode === "text") {
    const selector = "h1,h2,h3,h4,p,li,blockquote,[role=heading]";
    const elements = Array.from(document.querySelectorAll(selector)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).slice(0, limit || 120);
    const lines = elements.map((el) => {
      const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160);
      return `${el.tagName.toLowerCase()} ${text}`;
    }).filter((l) => l.trim().length > 3);
    return { url: location.href, title: document.title, scrollY: window.scrollY, lines };
  }
  document.querySelectorAll("[data-browse-ref]").forEach((el) => el.removeAttribute("data-browse-ref"));
  const selector = "a[href],button,input,textarea,select,[role],h1,h2,h3,h4,h5,h6,summary,details,label,[contenteditable=true],iframe,img[alt],[tabindex]";
  const elements = Array.from(document.querySelectorAll(selector)).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }).slice(0, limit || 200);
  const lines = [];
  elements.forEach((el, index) => {
    const ref = `e${index + 1}`;
    el.setAttribute("data-browse-ref", ref);
    const tag = el.tagName.toLowerCase();
    const name = (
      el.getAttribute("aria-label") ||
      el.getAttribute("placeholder") ||
      el.getAttribute("title") ||
      el.getAttribute("alt") ||
      (el.innerText || "").trim() ||
      ""
    ).replace(/\s+/g, " ").slice(0, 100);
    lines.push(`${ref} ${tag}${name ? ` "${name}"` : ""}`);
  });
  return { url: location.href, title: document.title, scrollY: window.scrollY, lines };
}

function getTextFn(offset, length) {
  const raw = (document.body?.innerText || "").replace(/\n{3,}/g, "\n\n");
  const start = Math.max(0, offset || 0);
  const end = start + (length || 8000);
  return {
    url: location.href,
    title: document.title,
    totalLength: raw.length,
    offset: start,
    nextOffset: end < raw.length ? end : null,
    text: raw.slice(start, end),
  };
}

function scrollFn({ direction, amount, x, y, query }) {
  // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
  const findElementFn = (q) => {
    if (!q) return null;
    try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
  };
  const el = findElementFn(query);
  if (el) el.scrollIntoView({ block: "center" });
  else if (direction === "top") window.scrollTo(x || 0, 0);
  else if (direction === "bottom") window.scrollTo(x || 0, document.body?.scrollHeight || 0);
  else if (direction === "left") window.scrollBy(-(amount || window.innerWidth * 0.9), y || 0);
  else if (direction === "right") window.scrollBy(amount || window.innerWidth * 0.9, y || 0);
  else if (direction === "up") window.scrollBy(x || 0, -(amount || window.innerHeight * 0.9));
  else window.scrollBy(x || 0, amount || window.innerHeight * 0.9); // down (default)
  return {
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    scrollHeight: document.body?.scrollHeight || 0,
    innerHeight: window.innerHeight,
  };
}

function clickFn(query) {
  // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
  const findElementFn = (q) => {
    if (!q) return null;
    try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
  };
  const element = findElementFn(query);
  if (!element) throw new Error(`element not found: ${query}`);
  element.scrollIntoView?.({ block: "center" });
  element.click();
  return { tag: element.tagName.toLowerCase(), text: (element.innerText || "").trim().slice(0, 120) };
}

function fillFn({ query, value }) {
  // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
  const findElementFn = (q) => {
    if (!q) return null;
    try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
  };
  const element = findElementFn(query);
  if (!element) throw new Error(`element not found: ${query}`);
  const prototype = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (setter) setter.call(element, value);
  else element.value = value;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return { tag: element.tagName.toLowerCase(), value: element.value };
}

function typeFn({ query, text }) {
  // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
  const findElementFn = (q) => {
    if (!q) return null;
    try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
  };
  const element = findElementFn(query) || document.activeElement || document.body;
  element.focus?.();
  let inserted = false;
  try { inserted = document.execCommand("insertText", false, text); } catch { /* ignore */ }
  if (!inserted && "value" in element) {
    element.value = (element.value || "") + text;
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
  return { tag: element.tagName.toLowerCase(), value: "value" in element ? element.value : null };
}

function pressFn({ query, key }) {
  // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
  const findElementFn = (q) => {
    if (!q) return null;
    try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
  };
  const element = findElementFn(query) || document.activeElement || document.body;
  const init = { key, code: key, bubbles: true, cancelable: true };
  element.dispatchEvent(new KeyboardEvent("keydown", init));
  element.dispatchEvent(new KeyboardEvent("keypress", init));
  element.dispatchEvent(new KeyboardEvent("keyup", init));
  if (key === "Enter" && element.tagName === "INPUT" && element.form) element.form.requestSubmit?.();
  return { tag: element.tagName.toLowerCase(), key };
}

function waitForFn({ text, selector, urlContains, timeout }) {
  const deadline = Date.now() + (timeout || 10000);
  return new Promise((resolve, reject) => {
    const check = () => {
      const foundByText = text ? (document.body?.innerText || "").includes(text) : false;
      const foundByUrl = urlContains ? location.href.includes(urlContains) : false;
      let foundBySelector = false;
      if (selector) {
        try { foundBySelector = Boolean(document.querySelector(selector)); } catch { /* ignore */ }
      }
      if (foundByText || foundBySelector || foundByUrl) {
        resolve({ found: true, text: text || null, selector: selector || null, urlContains: urlContains || null, url: location.href });
      } else if (Date.now() >= deadline) {
        reject(new Error(`timed out waiting for ${text || selector || urlContains}`));
      } else {
        setTimeout(check, 200);
      }
    };
    check();
  });
}

async function inject(tabId, func, args = []) {
  // No `world` key: ISOLATED is already the default, and older Chromium and
  // Firefox builds reject the key outright, which would kill every tool.
  const results = await browser.scripting.executeScript({
    target: { tabId: Number(tabId) },
    func,
    args,
  });
  if (!results || !results.length) throw new Error("no result from tab");
  if (results[0].error) throw new Error(results[0].error.message || String(results[0].error));
  return results[0].result;
}

async function resolveTab(tabId) {
  if (tabId !== undefined && tabId !== null && tabId !== "") return Number(tabId);
  const [active] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!active) throw new Error("no active tab");
  return active.id;
}

// --- command dispatch -------------------------------------------------------

async function dispatchRun(tool, args) {
  switch (tool) {
    case "status":
      return { ok: true, linked: true, version: EXT_VERSION, tools: TOOL_NAMES };

    case "wakeup":
      // Safe no-op: the round trip through /poll proves the event page is alive.
      return { ok: true, version: EXT_VERSION, tools: TOOL_NAMES, time: Date.now() };

    case "tabs": {
      if (args.action === "new" || (!args.action && args.url)) {
        const tab = await createTab(args.url || "about:blank", args.active);
        let out = tab;
        try { if (!out?.url && out?.id != null) out = await getTab(out.id); } catch { /* best effort */ }
        return { tab: out?.id ?? tab?.id ?? null, url: out?.url || args.url || "about:blank", windowId: out?.windowId ?? tab?.windowId ?? null, title: out?.title || "" };
      }
      if (args.action === "close") {
        const tabId = await resolveTab(args.tab);
        await browser.tabs.remove(tabId);
        return { closed: tabId };
      }
      if (args.action === "activate") {
        const tabId = await resolveTab(args.tab);
        const tab = await getTab(tabId);
        await focusTab(tab);
        return { activated: tabId, windowId: tab.windowId, url: tab.url };
      }
      if (args.action === "recent") {
        if (!browser.sessions?.getRecentlyClosed) {
          throw new Error("tabs.recent requires the sessions API, which Firefox for Android does not implement");
        }
        const closed = await browser.sessions.getRecentlyClosed({ maxResults: 10 });
        const sidOf = (s) => s.sessionId ?? s.tab?.sessionId ?? null;
        return {
          recentlyClosed: closed.map((s, i) => ({
            index: i,
            sessionId: sidOf(s),
            tab: s.tab ? { id: s.tab.id, url: s.tab.url, title: s.tab.title, sessionId: s.tab.sessionId ?? s.sessionId ?? null } : null,
            windowId: s.window?.id ?? s.tab?.windowId ?? null,
            closedAt: s.lastModified,
          })),
        };
      }
      if (args.action === "restore") {
        if (!browser.sessions?.getRecentlyClosed) {
          throw new Error("tabs.restore requires the sessions API, which Firefox for Android does not implement");
        }
        const closed = await browser.sessions.getRecentlyClosed({ maxResults: 10 });
        const sidOf = (s) => s.sessionId ?? s.tab?.sessionId ?? null;
        const pick = args.sessionId
          ? closed.find((s) => sidOf(s) === args.sessionId)
          : closed[Number(args.index) || 0];
        if (!pick) throw new Error("no recently closed tab to restore");
        const sessionId = sidOf(pick);
        if (!sessionId) throw new Error("closed session has no session id");
        const restored = await browser.sessions.restore(sessionId);
        const restoredTab = restored?.tab || (restored?.window?.tabs && restored.window.tabs[0]) || null;
        return { restored: sessionId, tab: restoredTab?.id ?? null, windowId: restoredTab?.windowId ?? null, url: restoredTab?.url ?? null };
      }
      const tabs = await allTabs();
      return {
        tabs: tabs.map((tab) => ({
          id: tab.id, url: tab.url, title: tab.title, active: tab.active,
          windowId: tab.windowId, windowType: tab.windowType || null,
        })),
      };
    }

    case "navigate": {
      let tabId;
      let beforeUrl = null;
      if (args.tab !== undefined && args.tab !== null && args.tab !== "") {
        tabId = await resolveTab(args.tab);
        beforeUrl = (await getTab(tabId)).url;
        await browser.tabs.update(tabId, { url: args.url, active: Boolean(args.active) });
      } else {
        const tab = await createTab(args.url, args.active);
        tabId = tab.id;
      }
      const loaded = beforeUrl !== null
        ? await waitForNavSettle(tabId, beforeUrl, 12000)
        : await waitForLoad(tabId, 12000);
      return { tab: tabId, url: loaded?.url || args.url, title: loaded?.title || "" };
    }

    case "snapshot": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) return internalPageResult(tab, "Use tabs list to pick a web tab.");
      return inject(tabId, snapshotFn, [args.limit || 200, args.mode === "text" ? "text" : "elements"]);
    }

    case "get_text": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) return { ...internalPageResult(tab), text: "", totalLength: 0, offset: 0, nextOffset: null };
      return inject(tabId, getTextFn, [args.offset || 0, args.length || 8000]);
    }

    case "scroll": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot scroll internal page: ${tab.url}`);
      const result = await inject(tabId, scrollFn, [{
        direction: args.direction || "down",
        amount: args.amount,
        x: args.x,
        y: args.y,
        query: args.ref || args.selector || null,
      }]);
      return { tab: tabId, ...result };
    }

    case "click": {
      const tabId = await resolveTab(args.tab);
      const before = await getTab(tabId);
      const clicked = await inject(tabId, clickFn, [args.ref || args.selector]);
      const after = await waitForNavSettle(tabId, before.url, 3500);
      return { ...clicked, urlBefore: before.url, urlAfter: after?.url || before.url };
    }

    case "fill":
    case "type":
    case "press": {
      const tabId = await resolveTab(args.tab);
      const fn = tool === "fill" ? fillFn : tool === "type" ? typeFn : pressFn;
      const fnArgs = tool === "fill"
        ? [{ query: args.ref || args.selector, value: args.value }]
        : tool === "type"
          ? [{ query: args.ref || args.selector, text: args.text }]
          : [{ query: args.ref || args.selector, key: args.key }];
      return inject(tabId, fn, fnArgs);
    }

    case "wait_for": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot wait on internal page: ${tab.url}`);
      return inject(tabId, waitForFn, [{
        text: args.text || null,
        selector: args.selector || null,
        urlContains: args.urlContains || null,
        timeout: args.timeout || 10000,
      }]);
    }

    case "screenshot": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      await focusTab(tab);
      await sleep(args.delay ?? 600);
      const format = args.format === "jpeg" ? "jpeg" : "png";
      const options = { format };
      if (format === "jpeg") options.quality = args.quality ?? 85;
      let lastError = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const dataUrl = await browser.tabs.captureVisibleTab(tab.windowId ?? null, options);
          return { tab: tabId, windowId: tab.windowId ?? null, format, dataUrl };
        } catch (error) {
          lastError = error;
          await focusTab(tab);
          await sleep(600);
        }
      }
      throw lastError || new Error("screenshot failed");
    }

    default:
      throw new Error(`unknown tool: ${tool}`);
  }
}

let polling = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function settings() {
  const response = await fetch(browser.runtime.getURL("config.json"));
  const base = await response.json();
  return browser.storage.local.get({ port: base.port, token: base.token, extEnabled: true });
}

async function hello(port, token) {
  try {
    await fetch(`http://127.0.0.1:${port}/hello?token=${encodeURIComponent(String(token))}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ version: EXT_VERSION, tools: TOOL_NAMES }),
    });
  } catch { /* companion may be down; poll loop will retry */ }
}

// Tell the user the link state. Rate-limited so Android's kill/restart cycle
// does not spam: a "connected" within 10 minutes of the last update is silent,
// and an outage is only announced once per outage.
async function connNote(kind) {
  try {
    const { notifyConnection = true, connKind = null, connAt = 0 } =
      await browser.storage.local.get({ notifyConnection: true, connKind: null, connAt: 0 });
    const now = Date.now();
    if (kind === "lost" && connKind === "lost") return; // outage already announced
    if (kind === "connected" && connKind === "connected" && now - connAt < 60000) return;
    const quiet = kind === "connected" && connKind === "connected" && now - connAt < 600000;
    await browser.storage.local.set({ connKind: kind, connAt: now });
    if (!notifyConnection || quiet || !browser.notifications?.create) return;
    const returning = connKind === "lost" || (connKind === "connected" && now - connAt >= 600000);
    await browser.notifications.create("sentient-connection", {
      type: "basic",
      iconUrl: browser.runtime.getURL("icons/48.png"),
      title: kind === "lost" ? "Sentient Override: companion unreachable" : "Sentient Override: connected",
      message: kind === "lost"
        ? "Retrying automatically - the link restores itself. Open the browser if this lasts."
        : `${returning ? "Reconnected" : "Linked"} - extension v${EXT_VERSION} is ready for agents.`,
    });
  } catch { /* notifications are best-effort */ }
}

async function poll() {
  if (polling) return;
  polling = true;
  let saidHello = false;
  let failStreak = 0;
  while (true) {
    try {
      const { port, token, extEnabled } = await settings();
      if (extEnabled === false) {
        // User turned the extension off: idle without touching the companion.
        saidHello = false;
        await sleep(2000);
        continue;
      }
      if (!saidHello) { await hello(port, token); saidHello = true; }
      const auth = `?token=${encodeURIComponent(String(token))}`;
      const response = await fetch(`http://127.0.0.1:${port}/poll${auth}`);
      if (!response.ok) throw new Error(`poll returned ${response.status}`);
      const message = await response.json();
      failStreak = 0;
      connNote("connected");
      if (message && message.type === "command") {
        let reply;
        try {
          const value = await run(message.tool, message.args || {});
          reply = { id: message.id, ok: true, value };
        } catch (error) {
          reply = { id: message.id, ok: false, error: String(error?.message || error) };
        }
        await fetch(`http://127.0.0.1:${port}/result${auth}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(reply),
        });
      }
    } catch {
      saidHello = false;
      failStreak += 1;
      if (failStreak === 3) connNote("lost");
      await sleep(1500);
    }
  }
}

// --- wake-up listeners (Android: event page must restart polling) -----------

browser.alarms.create("browse-poll", { periodInMinutes: 0.25 });
browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "browse-poll") poll();
});
browser.runtime.onInstalled.addListener((details) => {
  poll();
  // Open setup on first install only — reopening on every update would be noise.
  if (details?.reason === "install") {
    browser.runtime.openOptionsPage?.().catch(() => {});
  }
});
browser.runtime.onStartup?.addListener(poll);
browser.tabs.onCreated.addListener(() => poll());
browser.tabs.onActivated.addListener(() => poll());
browser.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.status === "complete") poll();
});
// browser.windows does not exist on Firefox for Android; touching it at
// top level would throw during script evaluation and kill this whole file.
browser.windows?.onFocusChanged?.addListener(() => poll());
browser.action?.onClicked.addListener(() => {
  poll();
  browser.runtime.openOptionsPage?.().catch(() => {});
});
poll();
browser.notifications?.onClicked?.addListener(() => {
  browser.runtime.openOptionsPage?.().catch(() => {});
});
// ============================================================
// CLIPBOARD MANAGEMENT TOOLS (P0 FEATURE)
// ============================================================

/**
 * copy_text - Copies selected element text or page selection to clipboard
 * Usage: { tool: "copy_text", args: { ref: "selector", mode: "element|selection" } }
 */
async function copyTextFn({ ref, mode }) {
  // Mode: "element" - copy specific element's text, "selection" - copy current selection
  const modeIsElement = mode === "element";
  
  if (modeIsElement && ref) {
    // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
    const findElementFn = (q) => {
      if (!q) return null;
      try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
    };
    const element = findElementFn(ref);
    if (!element) throw new Error(`element not found: ${ref}`);
    await navigator.clipboard.writeText(element.innerText || element.value || "");
    return {
      ok: true,
      copied: element.innerText?.slice(0, 500) || element.value?.slice(0, 500) || "",
      source: "element",
      selector: ref
    };
  }
  
  // Default: copy current selection or full page text
  const selection = window.getSelection();
  let textToCopy = "";
  
  if (selection && selection.toString().trim()) {
    textToCopy = selection.toString();
  } else {
    // Fallback: get main content text
    textToCopy = (document.body?.innerText || document.body?.textContent || "").trim();
  }
  
  if (!textToCopy) {
    throw new Error("Nothing to copy - no selection and no content found");
  }
  
  await navigator.clipboard.writeText(textToCopy);
  return {
    ok: true,
    copied: textToCopy.slice(0, 500),
    source: "selection|fullpage",
    selector: null
  };
}

/**
 * paste_text - Pastes clipboard content into active element or specified element
 * Usage: { tool: "paste_text", args: { selector: "element selector" } }
 */
async function pasteTextFn({ selector, text: providedText }) {
  // Read clipboard content; the settings page passes it directly because the
  // target tab may not be the focused document when its button is clicked
  const text = providedText ?? await navigator.clipboard.readText();
  
  if (!text) {
    throw new Error("Clipboard is empty");
  }
  
  let targetElement;
  
  if (selector) {
    // Paste into specific element
    // inlined: executeScript serializes only this function into the page, so it cannot reach top-level helpers
    const findElementFn = (q) => {
      if (!q) return null;
      try { return document.querySelector(/^e\d+$/.test(q) ? `[data-browse-ref="${q}"]` : q); } catch { return null; }
    };
    targetElement = findElementFn(selector);
    if (!targetElement) throw new Error(`element not found: ${selector}`);
  } else {
    // Paste into active element
    targetElement = document.activeElement || document.body;
  }
  
  // Handle different element types
  const valueType = targetElement.tagName?.toLowerCase();
  
  if (targetElement instanceof HTMLTextAreaElement || targetElement instanceof HTMLInputElement) {
    targetElement.value = (targetElement.value || "") + text;
    targetElement.dispatchEvent(new Event("input", { bubbles: true }));
    targetElement.dispatchEvent(new Event("change", { bubbles: true }));
  } else if (targetElement instanceof HTMLDivElement || targetElement instanceof HTMLSpanElement) {
    // For contenteditable or display elements, insert at caret position
    targetElement.focus();
    // Simple approach: append to innerText
    const originalLength = targetElement.innerText?.length || 0;
    targetElement.innerText = (targetElement.innerText || "") + text;
  } else {
    // Generic: try to set value or innerText
    try {
      const prototype = Object.getPrototypeOf(targetElement);
      if (prototype.setValue) {
        prototype.setValue.call(targetElement, text);
      } else {
        targetElement.innerText = (targetElement.innerText || "") + text;
      }
    } catch {
      targetElement.innerText = (targetElement.innerText || "") + text;
    }
  }
  
  return {
    ok: true,
    pasted: text.slice(0, 500),
    source: selector ? "specific-element" : "active-element",
    selector: selector || "activeElement"
  };
}

// Add tools to TOOL_NAMES array (will be reflected in status tool)
TOOL_NAMES.push("copy_text", "paste_text");

// Extend the run function dispatch
async function clipboardRun(tool, args) {
  switch (tool) {
    case "copy_text": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot copy text from internal page: ${tab.url}`);
      return inject(tabId, copyTextFn, [{ ...args, ref: args.ref || args.selector, selector: args.selector || args.ref }]);
    }
    
    case "paste_text": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot paste text from internal page: ${tab.url}`);
      return inject(tabId, pasteTextFn, [{ ...args, ref: args.ref || args.selector, selector: args.selector || args.ref }]);
    }
    
    default:
      return await dispatchRun(tool, args);
  }
}

// ============================================================
// ELEMENT PICKER + ANNOTATED SCREENSHOTS (P0 FEATURE)
// ============================================================

/**
 * element_picker - Annotates page elements with numeric refs (e1, e2, e3, ...)
 * Usage: { tool: "element_picker", args: { mode: "elements|text", limit: 200 } }
 * 
 * This tool places data-browse-ref attributes on page elements,
 * allowing subsequent tools to reference them by ID (e1, e2, etc.)
 * 
 * Returns a map of ref -> element info that AI can use to construct
 * "click element e3" or "type into e5" commands.
 */
function elementPickerFn(mode, limit) {
  // Remove any existing refs from previous picker runs
  document.querySelectorAll("[data-browse-ref]").forEach((el) => el.removeAttribute("data-browse-ref"));
  
  const refs = {};
  const elements = [];
  
  let selector;
  if (mode === "text") {
    // Text mode: focus on readable elements
    selector = "h1,h2,h3,h4,p,li,blockquote,[role=heading],span,div";
  } else {
    // Elements mode: all interactive and structural elements
    selector = "a[href],button,input,textarea,select,[role],h1,h2,h3,h4,h5,h6,summary,details,label,[contenteditable=true],iframe,img[alt],[tabindex],div,section,article,nav,header,footer,main";
  }
  
  const elementsList = Array.from(document.querySelectorAll(selector)).filter((el) => {
    const r = el.getBoundingClientRect();
    // Filter out invisible, too small, or hidden elements
    return r.width > 0 && r.height > 0 && el.offsetWidth > 5 && el.offsetHeight > 5;
  }).slice(0, limit || 200);
  
  elementsList.forEach((el, index) => {
    const r = el.getBoundingClientRect();
    const ref = `e${index + 1}`;
    el.setAttribute("data-browse-ref", ref);
    
    const tag = el.tagName.toLowerCase();
    const name = (
      el.getAttribute("aria-label") ||
      el.getAttribute("placeholder") ||
      el.getAttribute("title") ||
      el.getAttribute("alt") ||
      (el.innerText || "").trim().slice(0, 80) ||
      ""
    ).replace(/\s+/g, " ").slice(0, 100);
    
    refs[ref] = {
      tag,
      name,
      x: r.left,
      y: r.top,
      width: r.width,
      height: r.height,
      area: r.width * r.height
    };
    
    elements.push(`${ref} ${tag}${name ? ` "${name}"` : ""}`);
  });
  
  return {
    url: location.href,
    title: document.title,
    scrollY: window.scrollY,
    mode,
    totalElements: elementsList.length,
    refs,  // Map of ref -> element info for AI to use
    elements: elements.join("\n")  // Human-readable list
  };
}

/**
 * get_picker_state - Returns the current element reference map
 * Usage: { tool: "get_picker_state", args: {} }
 */
function getPickerStateFn() {
  const refs = {};
  const elements = document.querySelectorAll("[data-browse-ref]");
  
  elements.forEach((el) => {
    const ref = el.getAttribute("data-browse-ref");
    if (ref) {
      const rect = el.getBoundingClientRect();
      refs[ref] = {
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || "").trim().slice(0, 100),
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height
      };
    }
  });
  
  return { refs };
}

// Add to TOOL_NAMES
TOOL_NAMES.push("element_picker", "get_picker_state");
// Wake-up command: lets an agent prove the extension is alive after Android froze it in the background.
TOOL_NAMES.push("wakeup");

// Extend run function
async function pickerRun(tool, args) {
  switch (tool) {
    case "element_picker": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot pick elements from internal page: ${tab.url}`);
      return inject(tabId, elementPickerFn, [args.mode || "elements", args.limit || 200]);
    }
    
    case "get_picker_state": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot get picker state from internal page: ${tab.url}`);
      return inject(tabId, getPickerStateFn, []);
    }
    
    default:
      return await clipboardRun(tool, args);
  }
}

