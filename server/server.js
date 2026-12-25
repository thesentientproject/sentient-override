// Local MCP companion for the custom "browse for Firefox" extension (v0.2.0).
// Run with Bun:  bun server/server.js
// Backward compatible with the legacy 0.1.0 add-on: legacy tools work as
// before; new tools are gated on the extension's /hello capability list.
// Improvements: commands wait for a briefly-sleeping extension instead of
// failing instantly, env overrides for port/token, richer local `status`,
// per-tool timeouts, and /hello-based extension info on /health.

import { createInterface } from "node:readline";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = join(root, "config.json");

function loadConfig() {
  if (!existsSync(configPath)) {
    const initial = { port: 19989, token: crypto.randomUUID().replace(/-/g, "") };
    writeFileSync(configPath, JSON.stringify(initial, null, 2) + "\n");
    console.error(`[browse] wrote ${configPath} — run ./build.sh so the extension picks up the token.`);
    return initial;
  }
  return JSON.parse(readFileSync(configPath, "utf8"));
}

const config = loadConfig();
const port = Number(process.env.BROWSE_PORT || config.port);
const token = String(process.env.BROWSE_TOKEN || config.token);
const screenshotsDir = join(root, "screenshots");
mkdirSync(screenshotsDir, { recursive: true });

const commandQueue = [];
let pollWaiters = [];
let activePoll = null; // newest /poll; older waiting requests belong to a dead/restarted worker
const inFlight = new Map(); // command id -> message handed to extension, awaiting /result
const DBG = process.env.BROWSE_DEBUG === "1";
const dbg = (...a) => { if (DBG) console.error("[dbg]", new Date().toISOString().slice(11, 23), ...a); };
let lastPoll = 0;
let extensionInfo = null; // from POST /hello (custom extension); null = legacy/unknown
let userEnabled = true;   // manual switch: false only after POST /bye (settings page)
const pending = new Map();
let requestId = 0;

// OpenCode may start this command once per running instance. Only one process
// can own the loopback port; later instances forward MCP calls to that owner.
let proxyMode = false;

const LEGACY_TOOLS = ["status", "tabs", "navigate", "snapshot", "click", "fill", "type", "press", "wait_for", "screenshot"];
// Tools (or tab actions) that only the custom extension implements.
const GATED_TOOLS = new Set(["get_text", "scroll", "wakeup"]);
const GATED_TAB_ACTIONS = new Set(["activate", "restore", "recent"]);

const TOOL_TIMEOUTS = { navigate: 60000, snapshot: 60000, get_text: 60000, screenshot: 60000, scroll: 30000, wait_for: 45000 };

function authorized(reqUrl) {
  return new URL(reqUrl).searchParams.get("token") === token;
}

function extensionConnected() {
  return Date.now() - lastPoll < 60000;
}
// Logical link: stays on while the browser sleeps or Android kills it, so the
// agent sees "reconnecting" instead of a drop. Only /bye turns it off.
function extensionLinked() {
  return !!extensionInfo && userEnabled;
}
function extensionState() {
  if (!extensionLinked()) return "off";
  return extensionConnected() ? "connected" : "reconnecting";
}

function notifyPollers() {
  const waiters = pollWaiters;
  pollWaiters = [];
  for (const wake of waiters) wake();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForConnection(timeoutMs) {
  if (!userEnabled) return false; // manual off: fail fast, never wait
  const deadline = Date.now() + timeoutMs;
  while (!extensionConnected() && Date.now() < deadline) {
    await sleep(250);
  }
  return extensionConnected();
}

const TOOLS = [
  { name: "status", description: "Check whether the Firefox extension is connected (answered locally by the companion).", inputSchema: { type: "object", properties: {} } },
  { name: "wakeup", description: "Ping the extension over its long-poll channel: proves the event page is alive and kicks its Android background poll. Safe no-op — call it to check liveness or before retrying tools after a freeze.", inputSchema: { type: "object", properties: {} } },
  {
    name: "tabs",
    description: "List (all windows), open, close, activate (bring to front), or restore recently closed tabs. action: list (default), new, close, activate, restore, recent.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["list", "new", "close", "activate", "restore", "recent"] },
        tab: { type: ["integer", "string"], description: "Tab id; defaults to the active tab." },
        url: { type: "string", description: "URL for action=new." },
        active: { type: "boolean", description: "Focus a newly opened tab." },
        sessionId: { type: "string", description: "For action=restore: session id from action=recent." },
        index: { type: "integer", description: "For action=restore: index into recently closed (default 0)." },
      },
    },
  },
  {
    name: "navigate",
    description: "Navigate a tab, or open a new one in the current window when no tab is given. Waits for load to complete.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string" },
        tab: { type: ["integer", "string"] },
        newTab: { type: "boolean" },
        active: { type: "boolean" },
      },
      required: ["url"],
    },
  },
  {
    name: "snapshot",
    description: "List visible interactive elements with refs (e1, e2, …) for click/fill/type. mode=text returns heading/paragraph lines instead.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, limit: { type: "integer" }, mode: { type: ["string", "null"], enum: ["elements", "text", null] } },
    },
  },
  {
    name: "get_text",
    description: "Get page innerText in slices (offset/length) for reading long pages and posts below the fold. Requires the custom extension.",
    inputSchema: {
      type: "object",
      properties: {
        tab: { type: ["integer", "string"] },
        offset: { type: "integer", description: "Character offset to start from (default 0)." },
        length: { type: "integer", description: "Max characters to return (default 8000)." },
      },
    },
  },
  {
    name: "scroll",
    description: "Scroll a page (direction down/up/top/bottom/left/right, or scroll a ref/selector into view). Requires the custom extension.",
    inputSchema: {
      type: "object",
      properties: {
        tab: { type: ["integer", "string"] },
        direction: { type: "string", enum: ["down", "up", "top", "bottom", "left", "right"] },
        amount: { type: "integer", description: "Pixels to scroll (default ~90% of viewport)." },
        ref: { type: "string" },
        selector: { type: "string" },
      },
    },
  },
  {
    name: "click",
    description: "Click an element by ref (e1) or CSS selector. Waits briefly for any resulting navigation to settle.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" } },
    },
  },
  {
    name: "fill",
    description: "Set the value of an input, textarea or select.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" }, value: { type: "string" } },
      required: ["value"],
    },
  },
  {
    name: "type",
    description: "Type text into the focused element or a chosen ref/selector.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" }, text: { type: "string" } },
      required: ["text"],
    },
  },
  {
    name: "press",
    description: "Dispatch a key press to a ref/selector or the focused element.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" }, key: { type: "string" } },
      required: ["key"],
    },
  },
  {
    name: "wait_for",
    description: "Wait until text appears on the page, a CSS selector matches, or the URL contains a substring.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, text: { type: "string" }, selector: { type: "string" }, urlContains: { type: "string" }, timeout: { type: "integer" } },
    },
  },
  {
    name: "screenshot",
    description: "Bring the tab to front and capture its visible area to a PNG/JPEG file. Returns the path.",
    inputSchema: {
      type: "object",
      properties: {
        tab: { type: ["integer", "string"] },
        format: { type: "string", enum: ["png", "jpeg"] },
        quality: { type: "integer", description: "JPEG quality 0-100 (default 85)." },
        delay: { type: "integer", description: "Ms to wait after bringing tab to front (default 600)." },
      },
    },
  },
  {
    name: "copy_text",
    description: "Copy an element's text (ref/selector) or the current page selection to the clipboard.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" }, mode: { type: "string", enum: ["element", "selection"] } },
    },
  },
  {
    name: "paste_text",
    description: "Paste clipboard text into the focused element or a chosen ref/selector.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, ref: { type: "string" }, selector: { type: "string" } },
    },
  },
  {
    name: "element_picker",
    description: "Annotate page elements with refs (e1, e2, ...) and return the reference map for use with click/fill/type.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] }, mode: { type: "string", enum: ["elements", "text"] }, limit: { type: "integer" } },
    },
  },
  {
    name: "get_picker_state",
    description: "Return the current element reference map created by element_picker.",
    inputSchema: {
      type: "object",
      properties: { tab: { type: ["integer", "string"] } },
    },
  },
];

function gateError(tool, args) {
  if (!userEnabled) return "extension is turned off in its settings - turn it back on to drive the browser";
  const needsCustom =
    GATED_TOOLS.has(tool) ||
    (tool === "tabs" && GATED_TAB_ACTIONS.has(args?.action || "list"));
  if (!needsCustom) return null;
  const caps = extensionInfo?.tools || [];
  if (caps.includes(tool) || caps.includes(`tabs.${args?.action}`)) return null;
  return `tool "${tool}"${tool === "tabs" ? ` action "${args.action}"` : ""} requires the custom browse extension v0.2.0+ (connected: ${extensionInfo?.version || "legacy/unknown"})`;
}

async function enqueue(tool, args, timeoutMs = 30000) {
  if (!(await waitForConnection(timeoutMs))) {
    throw new Error(userEnabled
      ? "Firefox extension is not connected (waited for it to wake; bring Firefox to the front)"
      : "extension is turned off in its settings - turn it back on to drive the browser");
  }
  const id = String(++requestId);
  dbg("enqueue id=" + id + " tool=" + tool + " args=" + JSON.stringify(args || {}) + " timeout=" + timeoutMs);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      dbg("timeout id=" + id + " tool=" + tool);
      inFlight.delete(id);
      pending.delete(id);
      reject(new Error(`timed out waiting for extension (tool: ${tool})`));
    }, timeoutMs);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    commandQueue.push({ type: "command", id, tool, args });
    notifyPollers();
  });
}

async function callExtension(tool, args, timeoutMs = 30000) {
  // In proxy mode the owner instance holds extensionInfo, so it gates: a local
  // check here would always see "legacy/unknown" and reject gated tools.
  if (!proxyMode) {
    const gated = gateError(tool, args);
    if (gated) throw new Error(gated);
    return enqueue(tool, args, timeoutMs);
  }
  const response = await fetch(
    `http://127.0.0.1:${port}/command?token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tool, args }),
      signal: AbortSignal.timeout(timeoutMs + 5000),
    },
  );
  const reply = await response.json();
  if (!reply.ok) throw new Error(reply.error || "companion proxy error");
  return reply.value;
}

let server;
try {
  server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  idleTimeout: 120,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/hello" && req.method === "POST") {
      if (!authorized(url)) return new Response("unauthorized", { status: 401 });
      let body;
      try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
      dbg("hello version=" + body.version + " tools=" + (Array.isArray(body.tools) ? body.tools.length : "?"));
      // A worker that restarted may have swallowed read-only commands in flight;
      // hand those to the new poller (side-effecting commands still time out).
      for (const msg of [...inFlight.values()]) {
        const action = msg.args?.action || "list";
        const readOnly = ["snapshot", "get_text", "screenshot", "wait_for", "element_picker", "get_picker_state", "status", "wakeup"].includes(msg.tool)
          || (msg.tool === "tabs" && (action === "list" || action === "recent"));
        if (readOnly) {
          inFlight.delete(msg.id);
          commandQueue.unshift(msg);
        }
      }
      // tools may be omitted (the settings page re-hellos after ext-on); keep the caps the extension last reported
      extensionInfo = { version: String(body.version || "unknown"), tools: Array.isArray(body.tools) ? body.tools : (extensionInfo?.tools || []) };
      lastPoll = Date.now();
      userEnabled = true;
      return Response.json({ ok: true });
    }
    if (url.pathname === "/bye" && req.method === "POST") {
      if (!authorized(url)) return new Response("unauthorized", { status: 401 });
      userEnabled = false;
      return Response.json({ ok: true });
    }
    if (url.pathname === "/command" && req.method === "POST") {
      if (!authorized(url)) return new Response("unauthorized", { status: 401 });
      let body;
      try { body = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
      try {
        const gated = gateError(body.tool, body.args || {});
        if (gated) throw new Error(gated);
        const value = await enqueue(body.tool, body.args || {}, TOOL_TIMEOUTS[body.tool] || 30000);
        return Response.json({ ok: true, value });
      } catch (error) {
        return Response.json({ ok: false, error: error.message });
      }
    }
    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        extensionConnected: extensionConnected(),
        state: extensionState(),
        enabled: userEnabled,
        extension: extensionInfo || { version: "legacy/unknown", tools: LEGACY_TOOLS },
        queued: commandQueue.length,
        lastPollAgeMs: lastPoll ? Date.now() - lastPoll : null,
      });
    }
    if (url.pathname === "/poll") {
      if (!authorized(url)) {
        console.error("[browse] poll rejected: bad token");
        return new Response("unauthorized", { status: 401 });
      }
      lastPoll = Date.now();
      dbg("poll start activePoll=" + !!activePoll + " queue=" + commandQueue.length);
      if (activePoll) activePoll.supersede();
      let outcome = "command";
      if (!commandQueue.length) {
        await new Promise((resolve) => {
          let done = false;
          let timer;
          const finish = (why) => {
            if (done) return;
            done = true;
            outcome = why;
            dbg("poll finish why=" + why + " queue=" + commandQueue.length);
            clearTimeout(timer);
            pollWaiters = pollWaiters.filter((w) => w !== wake);
            if (activePoll?.wake === wake) activePoll = null;
            resolve();
          };
          const wake = () => finish("command");
          timer = setTimeout(() => finish("timeout"), 10000);
          activePoll = { wake, supersede: () => finish("superseded") };
          pollWaiters.push(wake);
        });
        lastPoll = Date.now();
      }
      // A superseded waiter must not steal a queued command from the live poller.
      if (outcome === "superseded") return Response.json({ type: "keepalive" });
      const msg = commandQueue.shift() || { type: "keepalive" };
      if (msg.type === "command") inFlight.set(msg.id, msg);
      dbg("poll return outcome=" + outcome + " msg=" + (msg.type || "") + " id=" + (msg.id || "") + " tool=" + (msg.tool || "") + " queue=" + commandQueue.length);
      return Response.json(msg);
    }
    if (url.pathname === "/result") {
      if (!authorized(url)) return new Response("unauthorized", { status: 401 });
      let reply;
      try { reply = await req.json(); } catch { return new Response("bad json", { status: 400 }); }
      const waiter = pending.get(String(reply.id));
      dbg("result id=" + reply.id + " ok=" + reply.ok + " known=" + !!waiter + " error=" + (reply.error || ""));
      if (!waiter) return Response.json({ ignored: true });
      inFlight.delete(String(reply.id));
      pending.delete(String(reply.id));
      if (reply.ok) waiter.resolve(reply.value);
      else waiter.reject(new Error(reply.error || "extension error"));
      return Response.json({ ok: true });
    }
    return new Response("not found", { status: 404 });
  },
  });
} catch (error) {
  if (error?.code !== "EADDRINUSE") throw error;
  const health = await fetch(`http://127.0.0.1:${port}/health`)
    .then((response) => response.json())
    .catch(() => null);
  if (!health?.ok) {
    console.error(`[browse] port ${port} is in use by an unknown process`);
    process.exit(1);
  }
  proxyMode = true;
  console.error(`[browse] companion already listening on ${port}; running as MCP proxy`);
}

function rpcResult(id, result) { return { jsonrpc: "2.0", id, result }; }
function rpcError(id, code, message) { return { jsonrpc: "2.0", id, error: { code, message } }; }
function contentOf(value) {
  return [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }];
}

async function handle(message) {
  const { method, params = {}, id } = message;
  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: params.protocolVersion || "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "browse-firefox", version: "0.2.3" },
    });
  }
  if (method === "tools/list") return rpcResult(id, { tools: TOOLS });
  if (method === "ping") return rpcResult(id, {});
  if (method === "tools/call") {
    const name = params.name;
    if (!TOOLS.some((tool) => tool.name === name)) return rpcError(id, -32602, `unknown tool: ${name}`);
    try {
      if (name === "status") {
        // Answered locally: works even while the extension sleeps, so callers
        // can distinguish "companion up" from "extension connected". In proxy
        // mode the owner holds that state, so read it from there.
        let value;
        if (proxyMode) {
          const health = await fetch(`http://127.0.0.1:${port}/health`)
            .then((response) => response.json())
            .catch(() => null);
          value = health
            ? { ok: true, linked: health.state !== "off", state: health.state, enabled: health.enabled, extensionConnected: health.extensionConnected, extension: health.extension, queued: health.queued, lastPollAgeMs: health.lastPollAgeMs, port }
            : { ok: false, linked: false, state: "off", enabled: false, extensionConnected: false, error: "owner companion unreachable", port };
        } else {
          value = {
            ok: true,
            linked: extensionLinked(),
            state: extensionState(),
            enabled: userEnabled,
            extensionConnected: extensionConnected(),
            extension: extensionInfo || { version: "legacy/unknown", tools: LEGACY_TOOLS },
            queued: commandQueue.length,
            lastPollAgeMs: lastPoll ? Date.now() - lastPoll : null,
            port,
          };
        }
        const structured = (value !== null && typeof value === "object" && !Array.isArray(value)) ? { structuredContent: value } : {};
        return rpcResult(id, { content: contentOf(value), ...structured, isError: false });
      }
      let value = await callExtension(name, params.arguments || {}, TOOL_TIMEOUTS[name] || 30000);
      if (name === "screenshot" && value?.dataUrl) {
        const ext = value.format === "jpeg" ? "jpg" : "png";
        const filepath = join(screenshotsDir, `firefox-${Date.now()}.${ext}`);
        writeFileSync(filepath, Buffer.from(value.dataUrl.split(",")[1] || "", "base64"));
        value = { tab: value.tab, windowId: value.windowId ?? null, format: value.format || "png", path: filepath };
      }
      const structured = (value !== null && typeof value === "object" && !Array.isArray(value)) ? { structuredContent: value } : {};
      return rpcResult(id, { content: contentOf(value), ...structured, isError: false });
    } catch (error) {
      return rpcResult(id, { content: contentOf(error.message), isError: true });
    }
  }
  if (id !== undefined) return rpcError(id, -32601, `method not found: ${method}`);
  return null;
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on("line", async (line) => {
  if (!line.trim()) return;
  let message;
  try { message = JSON.parse(line); } catch { return; }
  const reply = await handle(message);
  if (reply) process.stdout.write(JSON.stringify(reply) + "\n");
});

if (proxyMode) {
  console.error(`[browse] MCP proxy -> http://127.0.0.1:${port} (shared companion)`);
} else {
  console.error(`[browse] companion listening on http://127.0.0.1:${port} (HTTP long-poll)`);
  console.error(`[browse] token: ${token}`);
  console.error("[browse] add this MCP server to your client:");
  console.error(JSON.stringify({ mcpServers: { browse: { command: "bun", args: [join(root, "server", "server.js")] } } }));
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => { server?.stop(); process.exit(0); });
}
