#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { EXAMPLE_CARDS } from "../src/examples.js";
import { exportCardJson } from "../src/exporter.js";

mkdirSync(new URL("../examples/", import.meta.url), { recursive: true });
for (const example of Object.values(EXAMPLE_CARDS)) {
  const path = new URL(`../examples/${example.id}.json`, import.meta.url);
  writeFileSync(path, exportCardJson(example.payload));
  console.log(`wrote examples/${example.id}.json`);
}
