// Drives the sentient-override MCP server over stdio and exercises every tool
// the README advertises against a local test page. Asserts on real outcomes,
// not just the absence of an error, and cleans up the tabs it opens.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const ROOT = "/data/user/0/ai.antigem/files/home/projects/sentient-override";
const SERVER = `${ROOT}/server/server.js`;
const SITE = "http://127.0.0.1:8899/index.html";
const SECOND = "http://127.0.0.1:8899/second.html";

const child = spawn("bun", [SERVER], { stdio: ["pipe", "pipe", "pipe"] });
let buf = "";
const pending = new Map();
let nextId = 1;

// The extension rate-limits to one action/second and takes a 2s quiet pause
// after every ten actions (README, Safety). Pace calls the same way.
let actions = 0;
const pace = () => new Promise((r) => setTimeout(r, ++actions % 8 === 0 ? 2600 : 1150));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

child.stdout.on("data", (d) => {
  buf += d.toString();
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    } catch { /* partial line */ }
  }
});
child.stderr.on("data", () => {});

function rpc(method, params, timeoutMs = 90000) {
  const id = nextId++;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve({ error: { message: `rpc timeout after ${timeoutMs}ms (${method})` } });
    }, timeoutMs);
    pending.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
}

async function call(name, args = {}, timeoutMs) {
  await pace();
  const res = await rpc("tools/call", { name, arguments: args }, timeoutMs);
  if (res.error) return { ok: false, error: res.error.message };
  const r = res.result || {};
  const text = (r.content || []).map((c) => c.text || "").join("\n");
  if (r.isError) return { ok: false, error: text.slice(0, 300) };
  let value = r.structuredContent;
  if (value === undefined) {
    try { value = JSON.parse(text); } catch { value = text; }
  }
  return { ok: true, value };
}

let pass = 0, fail = 0;
function check(label, cond, detail) {
  if (cond) { pass++; console.log(`PASS  ${label.padEnd(32)} ${detail}`); }
  else { fail++; console.log(`FAIL  ${label.padEnd(32)} ${detail}`); }
}
function info(label, detail) { console.log(`INFO  ${label.padEnd(32)} ${detail}`); }

const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "feature-check", version: "2" } });
check("initialize", !!init.result, init.result?.serverInfo?.name || JSON.stringify(init).slice(0, 120));

const list = await rpc("tools/list", {});
const names = ((list.result && list.result.tools) || []).map((t) => t.name);
const README_TOOLS = ["status","wakeup","navigate","tabs","snapshot","get_text","scroll","click","fill","type","press","wait_for","screenshot","copy_text","paste_text","element_picker","get_picker_state"];
const missing = README_TOOLS.filter((t) => !names.includes(t));
check("tools/list == README", missing.length === 0, `${names.length} tools, missing: ${missing.length ? missing.join(",") : "none"}`);

// --- status ---
const st = await call("status");
check("status", st.ok && st.value?.linked === true && st.value?.state === "connected" && st.value?.extension?.version === "0.2.3",
  st.ok ? `state=${st.value.state} ext=${st.value.extension?.version} port=${st.value.port}` : st.error);

const wk = await call("wakeup");
check("wakeup", wk.ok && wk.value?.ok === true && wk.value?.version === "0.2.3",
  wk.ok ? `alive, tools=${(wk.value?.tools || []).length}` : wk.error);

// --- open our own tab and wait for the page to actually load ---
const t = await call("tabs", { action: "new", url: SITE, active: true });
const tab = t.ok && typeof t.value === "object" ? (t.value.tab ?? t.value.id ?? t.value.tabId) : undefined;
check("tabs.new", !!tab, tab ? `tab=${tab}` : JSON.stringify(t).slice(0, 160));

const loaded = await call("wait_for", { tab, urlContains: "index.html", timeout: 20000 }, 40000);
check("page loaded", loaded.ok, loaded.ok ? "index.html in url" : loaded.error);

const listTabs = await call("tabs", { action: "list" });
const tabArr = Array.isArray(listTabs.value) ? listTabs.value : (listTabs.value?.tabs || []);
check("tabs.list", listTabs.ok && tabArr.length > 0, `${tabArr.length} tabs`);

// --- read the page ---
const snap = await call("snapshot", { tab, limit: 60 });
const snapRefs = [...JSON.stringify(snap.value || {}).matchAll(/"ref"\s*:\s*"(e\d+)"/g)].map((m) => m[1])
  .concat(((snap.value || {}).lines || []).map((l) => String(l).split(/\s+/)[0]).filter((x) => /^e\d+$/.test(x)));
check("snapshot has refs", snap.ok && snapRefs.length > 0, `${snapRefs.length} refs (${snapRefs.slice(0, 5).join(",")})`);

const txt = await call("get_text", { tab, offset: 0, length: 300 });
const txtStr = JSON.stringify(txt.value ?? "");
check("get_text", txt.ok && txtStr.includes("Sentient Override Feature Test"), `len=${txtStr.length}`);

const sc = await call("scroll", { tab, direction: "down", amount: 1200 });
check("scroll.down", sc.ok, JSON.stringify(sc.value ?? sc.error).slice(0, 90));

const scBottom = await call("scroll", { tab, direction: "bottom" });
const bottomTxt = await call("get_text", { tab, offset: 0, length: 20000 });
check("scroll.bottom reaches marker", scBottom.ok && JSON.stringify(bottomTxt.value ?? "").includes("BOTTOM_MARKER_TEXT_9f3a"),
  bottomTxt.ok ? "marker found in text" : (bottomTxt.error || "marker missing"));

const scTop = await call("scroll", { tab, direction: "top" });
check("scroll.top", scTop.ok, JSON.stringify(scTop.value ?? scTop.error).slice(0, 90));

// --- form interaction: verify the DOM actually changed ---
const fill = await call("fill", { tab, selector: "#name", value: "SENTIENT_TEST" });
const verifyFill = await call("copy_text", { tab, selector: "#name", mode: "element" });
check("fill #name", fill.ok && JSON.stringify(verifyFill.value ?? "").includes("SENTIENT_TEST"),
  verifyFill.ok ? `value now = ${String(verifyFill.value?.copied ?? "").slice(0, 40)}` : (verifyFill.error || fill.error));

const type = await call("type", { tab, selector: "#msg", text: "typed by agent" });
const verifyType = await call("copy_text", { tab, selector: "#msg", mode: "element" });
check("type #msg", type.ok && JSON.stringify(verifyType.value ?? "").includes("typed by agent"),
  verifyType.ok ? `value now = ${String(verifyType.value?.copied ?? "").slice(0, 40)}` : (verifyType.error || type.error));

const fillSelect = await call("fill", { tab, selector: "#color", value: "green" });
check("fill select", fillSelect.ok, JSON.stringify(fillSelect.value ?? fillSelect.error).slice(0, 90));

const press = await call("press", { tab, selector: "#name", key: "Tab" });
check("press Tab", press.ok, JSON.stringify(press.value ?? press.error).slice(0, 90));

// --- clipboard round trip ---
const copy = await call("copy_text", { tab, selector: "#target", mode: "element" });
check("copy_text", copy.ok && JSON.stringify(copy.value ?? "").includes("TARGET_ELEMENT_FOR_PICKER_7c2e"),
  copy.ok ? `copied ${String(copy.value?.copied ?? "").slice(0, 40)}` : copy.error);

const paste = await call("paste_text", { tab, selector: "#name" });
const verifyPaste = await call("copy_text", { tab, selector: "#name", mode: "element" });
check("paste_text round trip", paste.ok && JSON.stringify(verifyPaste.value ?? "").includes("TARGET_ELEMENT_FOR_PICKER_7c2e"),
  verifyPaste.ok ? `value now = ${String(verifyPaste.value?.copied ?? "").slice(0, 40)}` : (verifyPaste.error || paste.error));

// --- element picker ---
const pick = await call("element_picker", { tab, mode: "elements", limit: 60 });
const pickRefs = Object.keys((pick.value && pick.value.refs) || {});
check("element_picker has refs", pick.ok && pickRefs.length > 0, `${pickRefs.length} refs (${pickRefs.slice(0, 5).join(",")})`);

const pickState = await call("get_picker_state", { tab });
const stateRefs = Object.keys((pickState.value && pickState.value.refs) || {});
check("get_picker_state", pickState.ok && stateRefs.length > 0, `${stateRefs.length} refs`);

// --- navigation + wait ---
const click = await call("click", { tab, selector: "#link" }, 70000);
check("click #link", click.ok, JSON.stringify(click.value ?? click.error).slice(0, 110));

const wait = await call("wait_for", { tab, urlContains: "second.html", timeout: 15000 }, 30000);
check("wait_for urlContains", wait.ok, wait.ok ? "second.html matched" : wait.error);

const waitText = await call("wait_for", { tab, text: "SECOND_PAGE_MARKER_4b8d", timeout: 15000 }, 30000);
check("wait_for text", waitText.ok, waitText.ok ? "marker text found" : waitText.error);

const navBack = await call("navigate", { tab, url: SITE }, 70000);
check("navigate", navBack.ok && String(navBack.value?.url || "").includes("index.html"),
  navBack.ok ? `url=${navBack.value?.url} title=${navBack.value?.title}` : navBack.error);

// --- screenshot ---
const shot = await call("screenshot", { tab, format: "png" }, 70000);
const shotPath = shot.ok && typeof shot.value === "object" ? shot.value.path : undefined;
check("screenshot writes file", shot.ok && !!shotPath && existsSync(shotPath),
  shot.ok ? (shotPath && existsSync(shotPath) ? `wrote ${shotPath}` : `claimed ${shotPath} but file missing`) : shot.error);

// --- tab lifecycle (also cleans up the tab we opened) ---
const act = await call("tabs", { action: "activate", tab });
check("tabs.activate", act.ok, JSON.stringify(act.value ?? act.error).slice(0, 90));

const close = await call("tabs", { action: "close", tab });
check("tabs.close", close.ok, JSON.stringify(close.value ?? close.error).slice(0, 90));

const recent = await call("tabs", { action: "recent" });
check("tabs.recent", recent.ok, JSON.stringify(recent.value ?? recent.error).slice(0, 110));

const recentList = recent.ok && typeof recent.value === "object" ? (recent.value.recentlyClosed || []) : [];
// Firefox ESR's getRecentlyClosed() never exposes sessionId, so restore by index:
// the extension then restores the most recent closed session, which is this entry.
if (recentList.length) {
  const restore = await call("tabs", { action: "restore", index: 0 });
  check("tabs.restore", restore.ok, JSON.stringify(restore.value ?? restore.error).slice(0, 110));
  // close the restored test tab again so nothing is left behind
  const after = await call("tabs", { action: "list" });
  const arr = Array.isArray(after.value) ? after.value : (after.value?.tabs || []);
  const leftovers = arr.filter((x) => String(x.url || "").includes("127.0.0.1:8899"));
  for (const tb of leftovers) await call("tabs", { action: "close", tab: tb.id ?? tb.tabId });
  info("cleanup", `closed ${leftovers.length} leftover test tab(s)`);
} else {
  info("tabs.restore", "skipped — no recently closed tabs");
}

console.log(`\nTOTAL pass=${pass} fail=${fail}`);
child.kill();
process.exit(fail > 0 ? 1 : 0);
