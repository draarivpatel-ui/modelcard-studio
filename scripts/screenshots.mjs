#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { requireChromeExecutable } from "./chrome-path.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.SHOT_PORT || 4191);
const chrome = requireChromeExecutable();
const outDir = resolve(process.env.SHOT_DIR || join(root, "docs"));
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [join(root, "scripts/serve.mjs"), `--port=${port}`], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`);
      if (res.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error("local server did not start");
}

function pngSize(file) {
  const buf = readFileSync(file);
  if (buf.toString("ascii", 1, 4) !== "PNG") throw new Error(`${file} is not a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const shots = [
  ["editor-clean.png", "/?example=clean"],
  ["validation-flawed.png", "/?example=flawed"],
  ["markdown-preview.png", "/?example=flawed&panel=markdown"]
];

try {
  await waitForServer();
  for (const [name, path] of shots) {
    const profile = mkdtempSync(join(tmpdir(), "modelcard-shot-"));
    const out = join(outDir, name);
    const url = `http://127.0.0.1:${port}${path}`;
    const run = spawnSync(chrome, [
      "--headless=new",
      "--mute-audio",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-blink-features=AutomationControlled",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--user-data-dir=${profile}`,
      "--window-size=1440,900",
      "--virtual-time-budget=1800",
      `--screenshot=${out}`,
      url
    ], { encoding: "utf8", timeout: 30000 });
    rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
    if (run.status !== 0) throw new Error(`Chrome failed for ${name}: ${run.stderr || run.stdout}`);
    const size = pngSize(out);
    if (size.width !== 1440 || size.height !== 900) throw new Error(`${name} is ${size.width}x${size.height}, expected 1440x900`);
    console.log(`${name} ${size.width}x${size.height}`);
  }
} finally {
  server.kill("SIGTERM");
}
