#!/usr/bin/env node
// Replays the video step selectors in a real headless browser and verifies coordinate hit tests.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { requireChromeExecutable } from "./chrome-path.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const steps = JSON.parse(readFileSync(join(root, "video/steps.json"), "utf8"));
const port = Number(process.env.VIDEO_CHECK_PORT || 4192);
const chromePath = requireChromeExecutable();
const server = spawn(process.execPath, [join(root, "scripts/serve.mjs"), `--port=${port}`], { stdio: "ignore" });
const profile = mkdtempSync(join(tmpdir(), "modelcard-video-check-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let chrome;
let ws;
const failures = [];

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error("server did not start");
}

function cleanup() {
  try { ws?.close(); } catch {}
  try { if (chrome && chrome.exitCode === null) chrome.kill("SIGTERM"); } catch {}
  try { server.kill("SIGTERM"); } catch {}
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

try {
  await waitForServer();
  chrome = spawn(chromePath, [
    "--headless=new", "--mute-audio", "--no-first-run", "--no-default-browser-check",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "--window-size=1920,1080",
    "--hide-scrollbars", "about:blank"
  ], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error("Chrome did not expose DevTools");
  const devtoolsPort = readFileSync(portFile, "utf8").split("\n")[0].trim();
  const version = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json/version`)).json();
  ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let msgId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = ++msgId;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  await page("Page.enable");
  await page("Runtime.enable");
  await page("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await page("Page.navigate", { url: `http://127.0.0.1:${port}/?example=clean` });
  await sleep(1200);

  const evaluate = async (expression) => {
    const result = await page("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const hitTest = async (selector) => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return { ok: false, reason: "missing" };
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (!r.width || !r.height) return { ok: false, reason: "zero-size" };
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return { ok: false, reason: "outside-viewport", x, y, top: r.top };
    const hit = document.elementFromPoint(x, y);
    return { ok: !!(hit && el.contains(hit)), reason: hit ? hit.tagName : "no-hit", x, y, top: r.top };
  })()`);

  for (const [index, step] of steps.entries()) {
    if ((step.do === "move" || step.do === "click") && step.selector) {
      const hit = await hitTest(step.selector);
      if (!hit.ok) failures.push(`step ${index + 1} ${step.do} ${step.selector}: ${hit.reason} at ${JSON.stringify(hit)}`);
    }
    if (step.do === "click" && step.selector) {
      const point = await evaluate(`(() => { const e=document.querySelector(${JSON.stringify(step.selector)}); if(!e) return null; const b=e.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
      if (point) {
        await page("Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y });
        await page("Input.dispatchMouseEvent", { type: "mousePressed", x: point.x, y: point.y, button: "left", clickCount: 1 });
        await page("Input.dispatchMouseEvent", { type: "mouseReleased", x: point.x, y: point.y, button: "left", clickCount: 1 });
        await sleep(180);
      }
    } else if (step.do === "select") {
      await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(step.selector)}); if (!e) throw new Error("missing select"); e.value = ${JSON.stringify(step.value)}; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); })()`);
      await sleep(180);
    } else if (step.do === "scrollTo") {
      await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(step.selector)}); if (!e) throw new Error("missing scroll target"); const top = e.getBoundingClientRect().top + scrollY - ${Number(step.offset ?? 80)}; scrollTo(0, Math.max(0, top)); })()`);
      await sleep(120);
    } else if (step.do === "scrollBy") {
      await evaluate(`scrollBy(0, ${Number(step.y || 0)})`);
    } else if (step.do === "eval") {
      await evaluate(step.js);
    }
  }

  if (pageErrors.length) failures.push(`page errors: ${pageErrors.join(" | ")}`);
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`video step check passed for ${steps.length} steps at 1920x1080`);
  }
} finally {
  cleanup();
}
