import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromeExecutableCandidates, findChromeExecutable, requireChromeExecutable } from "../scripts/chrome-path.mjs";

function makeHome() {
  return mkdtempSync(join(tmpdir(), "mcs-chrome-path-"));
}

test("CHROME_PATH is the first browser candidate", () => {
  const home = makeHome();
  try {
    const candidates = chromeExecutableCandidates({ env: { CHROME_PATH: "/custom/browser" }, home, systemCandidates: [] });
    assert.equal(candidates[0], "/custom/browser");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("Playwright Chromium is discovered in the Linux user cache", () => {
  const home = makeHome();
  try {
    const executable = join(home, ".cache", "ms-playwright", "chromium-1200", "chrome-linux", "chrome");
    mkdirSync(join(home, ".cache", "ms-playwright", "chromium-1200", "chrome-linux"), { recursive: true });
    writeFileSync(executable, "");
    assert.equal(findChromeExecutable({ env: {}, home, systemCandidates: [] }), executable);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("missing browser error explains CHROME_PATH", () => {
  const home = makeHome();
  try {
    assert.throws(
      () => requireChromeExecutable({ env: {}, home, systemCandidates: [] }),
      /CHROME_PATH/
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
