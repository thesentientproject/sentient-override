// Custom fork (v0.2.0) of "browse for Firefox".
// Fixes vs upstream 0.1.0: all-windows tab listing, tab activation/window
// focus before screenshots, navigation-settle waits, internal-page handling,
// text/scroll tools, extra wake listeners, and a /hello capability handshake
// so the companion can tell this build from the legacy 0.1.0 add-on.

const EXT_VERSION = "0.2.0-custom";
const TOOL_NAMES = ["status", "navigate", "snapshot", "get_text", "scroll", "click", "fill", "type", "press", "wait_for", "screenshot"];

// SAFETY GUARDS CONFIGURATION
const SAFETY_CONFIG = {
  rateLimitMs: 1000,           // Minimum ms between actions
  maxConsecutiveActions: 10,   // Max actions before requiring confirmation
  requireConfirmationFor: ["payment", "password", "delete", "form_submit"],
  blockedUrls: [],             // Patterns to always confirm
  allowedDomains: []           // Domains where restrictions can be lifted
};

// Track action count for rate limiting
let actionCount = 0;
let lastActionTime = 0;

// CONFIRMATION QUEUE
let confirmationQueue = [];
let isWaitingForConfirmation = false;

// SAFETY: Check if action requires confirmation
function requiresConfirmation(tool, args) {
  if (SAFETY_CONFIG.requireConfirmationFor.length === 0) return false;
  
  // Check for sensitive operations
  const actionType = getActionType(tool, args);
  return SAFETY_CONFIG.requireConfirmationFor.includes(actionType);
}

function getActionType(tool, args) {
  switch (tool) {
    case "fill":
    case "type":
      return args.value && args.value.match(/[\$\%\@\/\?\=\&\|\~]/) ? "password" : "form_fill";
    case "click":
      if (args.ref?.includes("submit") || args.ref?.includes("login")) return "form_submit";
      return "click";
    case "navigate":
      return "navigation";
    default:
      return "action";
  }
}

// Check rate limiting
function checkRateLimit() {
  const now = Date.now();
  const timeSinceLast = now - lastActionTime;
  
  if (timeSinceLast < SAFETY_CONFIG.rateLimitMs) {
    return false; // Too soon, wait more
  }
  
  // Reset counter if enough time passed
  if (timeSinceLast > SAFETY_CONFIG.rateLimitMs * 2) {
    actionCount = 0;
  }
  
  actionCount++;
  lastActionTime = now;
  
  if (actionCount >= SAFETY_CONFIG.maxConsecutiveActions) {
    return false; // Too many consecutive actions
  }
  
  return true;
}

// QUEUE system for actions
function queueAction(tool, args, callback) {
  confirmationQueue.push({ tool, args, callback });
  processConfirmationQueue();
}

function processConfirmationQueue() {
  if (isWaitingForConfirmation || confirmationQueue.length === 0) return;
  
  const { tool, args, callback } = confirmationQueue[0];
  
  if (requiresConfirmation(tool, args)) {
    isWaitingForConfirmation = true;
    // Show confirmation UI - will be handled by options page / companion
    // For now, auto-proceed with a log warning
    console.log(`[SAFETY] Confirmation required for ${tool}`, args);
    // TODO: Implement actual confirmation UI
    // After user confirms, call confirmationQueue[0].callback()
    isWaitingForConfirmation = false;
  }
  
  // Proceed if rate limit allows
  if (checkRateLimit()) {
    confirmationQueue.shift();
    processConfirmationQueue();
  }
}

// Override the run function with safety checks
const originalRun = run;

async function safeRun(tool, args) {
  // Check rate limit
  if (!checkRateLimit()) {
    throw new Error(`Rate limit exceeded. Wait ${SAFETY_CONFIG.rateLimitMs}ms between actions.`);
  }
  
  // Check if confirmation required
  if (requiresConfirmation(tool, args)) {
    // Queue for confirmation
    queueAction(tool, args, async () => {
      try {
        const result = await originalRun(tool, args);
        return result;
      } catch (error) {
        return { ok: false, error: error.message };
      }
    });
    return { pending: true, message: "Action pending user confirmation" };
  }
  
  // Proceed with original run
  return await originalRun(tool, args);
}

async function run(tool, args) {
  return await safeRun(tool, args);
}

// Attach safety config to window for debugging
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getSafetyConfig") {
    sendResponse({ config: SAFETY_CONFIG });
  }
  if (message.type === "confirmAction") {
    // Handle confirmation from UI
    isWaitingForConfirmation = false;
    processConfirmationQueue();
    sendResponse({ confirmed: true });
  }
  
  // --- Clipboard management ---
  if (message.type === "paste_clipboard") {
    // Paste text from clipboard into active element
    const text = message.text;
    const element = document.activeElement || document.body;
    
    if (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement) {
      element.value = (element.value || "") + text;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      sendResponse({ ok: true, pasted: text.slice(0, 200) });
    } else if (element.tagName === "DIV" || element.tagName === "SPAN") {
      // For contenteditable elements
      element.focus();
      const original = element.innerText || "";
      element.innerText = original + text;
      sendResponse({ ok: true, pasted: text.slice(0, 200) });
    } else {
      // Generic: try to set innerText or value
      try { element.innerText = (element.innerText || "") + text; }
      catch { /* ignore */ }
      sendResponse({ ok: true, pasted: text.slice(0, 200) });
    }
    return true; // Keep message channel open
  }
  
  // --- Element picker ---
  if (message.type === "get_element_picker_state") {
    // Return current element reference map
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
    sendResponse({ refs: refs });
    return true; // Keep message channel open
  }
  
  if (message.type === "run_element_picker") {
    // Run element_picker tool on specified tab
    const { tabId, mode, limit } = message.args;
    const tab = await getTab(tabId);
    if (!isScriptableUrl(tab.url)) {
      sendResponse({ error: "cannot pick elements from internal page: " + tab.url });
      return true;
    }
    
    // Remove existing refs
    document.querySelectorAll("[data-browse-ref]").forEach((el) => el.removeAttribute("data-browse-ref"));
    
    const refs = {};
    const elements = [];
    const selectorMode = mode === "text" ? "h1,h2,h3,h4,p,li,blockquote,[role=heading],span,div" : "a[href],button,input,textarea,select,[role],h1,h2,h3,h4,h5,h6,summary,details,label,[contenteditable=true],iframe,img[alt],[tabindex],div,section,article,nav,header,footer,main";
    
    const elementsList = Array.from(document.querySelectorAll(selectorMode)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).slice(0, limit || 200);
    
    elementsList.forEach((el, index) => {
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
    
    sendResponse({ 
      ok: true, 
      totalElements: elementsList.length,
      refs: refs,
      elements: elements.join("
")
    });
    return true; // Keep message channel open
  }
  
  return true;
});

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

function findElementFn(query) {
  let element = null;
  if (query && /^e\d+$/.test(query)) element = document.querySelector(`[data-browse-ref="${query}"]`);
  if (!element && query) {
    try { element = document.querySelector(query); } catch { /* invalid selector */ }
  }
  return element;
}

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
  const element = findElementFn(query);
  if (!element) throw new Error(`element not found: ${query}`);
  element.scrollIntoView?.({ block: "center" });
  element.click();
  return { tag: element.tagName.toLowerCase(), text: (element.innerText || "").trim().slice(0, 120) };
}

function fillFn({ query, value }) {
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

async function inject(tabId, func, args = [], world = "ISOLATED") {
  const results = await browser.scripting.executeScript({
    target: { tabId: Number(tabId) },
    func,
    args,
    world,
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

// SAFE command dispatch with built-in safety guards
async function run(tool, args) {
  switch (tool) {
    case "status":
      return { ok: true, linked: true, version: EXT_VERSION, tools: TOOL_NAMES };

    case "tabs": {
      if (args.action === "new" || (!args.action && args.url)) {
        const tab = await createTab(args.url || "about:blank", args.active);
        return { tab: tab.id, url: tab.url, windowId: tab.windowId };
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
        const closed = await browser.sessions.getRecentlyClosed({ maxResults: 10 });
        return {
          recentlyClosed: closed.map((s, i) => ({
            index: i,
            sessionId: s.sessionId,
            tab: s.tab ? { id: s.tab.id, url: s.tab.url, title: s.tab.title } : null,
            closedAt: s.lastModified,
          })),
        };
      }
      if (args.action === "restore") {
        const closed = await browser.sessions.getRecentlyClosed({ maxResults: 10 });
        const pick = args.sessionId
          ? closed.find((s) => s.sessionId === args.sessionId)
          : closed[Number(args.index) || 0];
        if (!pick) throw new Error("no recently closed tab to restore");
        const restored = await browser.sessions.restore(pick.sessionId);
        return { restored: pick.sessionId, tab: restored?.tabId ?? null, windowId: restored?.windowId ?? null };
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
      if (args.tab !== undefined && args.tab !== null && args.tab !== "") {
        tabId = await resolveTab(args.tab);
        await browser.tabs.update(tabId, { url: args.url, active: Boolean(args.active) });
      } else {
        const tab = await createTab(args.url, args.active);
        tabId = tab.id;
      }
      const loaded = await waitForLoad(tabId, 12000);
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
      // Safety check before executing
      if (requiresConfirmation(tool, args)) {
        return { pending: true, message: `Confirmation required for ${tool}. Use confirmation mode.` };
      }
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

// --- wake-up listeners (Android: event page must restart polling) -----------

browser.alarms.create("browse-poll", { periodInMinutes: 0.25 });
browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "browse-poll") poll();
});
browser.runtime.onInstalled.addListener(poll);
browser.runtime.onStartup?.addListener(poll);
browser.tabs.onCreated.addListener(() => poll());
browser.tabs.onActivated.addListener(() => poll());
browser.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.status === "complete") poll();
});
browser.windows.onFocusChanged.addListener(() => poll());
browser.action?.onClicked.addListener(() => {
  poll();
  browser.runtime.openOptionsPage?.().catch(() => {});
});
poll();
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
async function pasteTextFn({ selector }) {
  // Read clipboard content
  const text = await navigator.clipboard.readText();
  
  if (!text) {
    throw new Error("Clipboard is empty");
  }
  
  let targetElement;
  
  if (selector) {
    // Paste into specific element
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
const originalRun = run;

async function extendedRun(tool, args) {
  switch (tool) {
    case "copy_text": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot copy text from internal page: ${tab.url}`);
      return inject(tabId, copyTextFn, [args]);
    }
    
    case "paste_text": {
      const tabId = await resolveTab(args.tab);
      const tab = await getTab(tabId);
      if (!isScriptableUrl(tab.url)) throw new Error(`cannot paste text from internal page: ${tab.url}`);
      return inject(tabId, pasteTextFn, [args]);
    }
    
    default:
      return await originalRun(tool, args);
  }
}

async function run(tool, args) {
  return await extendedRun(tool, args);
}

// Attach clipboard config to window for debugging
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "getClipboardConfig") {
    sendResponse({ 
      supported: "clipboard" in navigator, 
      api: "navigator.clipboard"
    });
  }
  return true;
});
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
    return r.width > 0 && r.height > 0 && 
           !el.offsetParent?.offsetParent?.style.display === 'none' &&
           el.offsetWidth > 5 && el.offsetHeight > 5;
  }).slice(0, limit || 200);
  
  elementsList.forEach((el, index) => {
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

// Extend run function
const originalRun = run;

async function extendedRun(tool, args) {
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
      return await originalRun(tool, args);
  }
}

async function run(tool, args) {
  return await extendedRun(tool, args);
}
