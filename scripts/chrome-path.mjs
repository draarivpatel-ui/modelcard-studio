import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SYSTEM_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/opt/google/chrome/chrome",
  "/snap/bin/chromium"
];

function playwrightCandidates(home) {
  const roots = [
    join(home, ".cache", "ms-playwright"),
    join(home, "Library", "Caches", "ms-playwright")
  ];
  const candidates = [];
  for (const root of roots) {
    let entries;
    try {
      entries = readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    const names = entries
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("chromium"))
      .map((entry) => entry.name)
      .sort()
      .reverse();
    for (const name of names) {
      candidates.push(
        join(root, name, "chrome-linux", "chrome"),
        join(root, name, "chrome-linux", "headless_shell"),
        join(root, name, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
        join(root, name, "chrome-mac-arm64", "Chromium.app", "Contents", "MacOS", "Chromium")
      );
    }
  }
  return candidates;
}

export function chromeExecutableCandidates({
  env = process.env,
  home = homedir(),
  systemCandidates = SYSTEM_CANDIDATES
} = {}) {
  return [...new Set([
    ...(env.CHROME_PATH ? [env.CHROME_PATH] : []),
    ...systemCandidates,
    ...playwrightCandidates(home)
  ])];
}

export function findChromeExecutable(options = {}) {
  for (const candidate of chromeExecutableCandidates(options)) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export function requireChromeExecutable(options = {}) {
  const executable = findChromeExecutable(options);
  if (!executable) {
    throw new Error("Chrome or Chromium was not found. Install Chromium or set CHROME_PATH to the browser executable.");
  }
  return executable;
}
